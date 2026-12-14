package ingest

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"log"
	"mime"
	"mime/multipart"
	"mime/quotedprintable"
	"net/mail"
	"strings"
	"sync"
	"time"

	gosmtp "github.com/emersion/go-smtp"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"golang.org/x/net/html/charset"
)

// NewsletterServer runs a lightweight built-in inbound SMTP server
// that converts incoming Newsletter emails (including GBK/GB18030/ISO-8859-1 charsets)
// directly into persisted RSS items.
type NewsletterServer struct {
	store      *db.Store
	addr       string
	domain     string
	server     *gosmtp.Server
	connSem    chan struct{}
	onIngested func(sourceID string, inserted int)
}

func NewNewsletterServer(store *db.Store, addr, domain string) *NewsletterServer {
	ns := &NewsletterServer{
		store:   store,
		addr:    addr,
		domain:  strings.ToLower(strings.TrimSpace(domain)),
		connSem: make(chan struct{}, 16),
	}
	s := gosmtp.NewServer(ns)
	s.Addr = addr
	s.Domain = ns.domain
	s.ReadTimeout = 15 * time.Second
	s.WriteTimeout = 15 * time.Second
	s.MaxMessageBytes = 10 * 1024 * 1024 // 10MB max email
	s.MaxRecipients = 10
	s.AllowInsecureAuth = true
	ns.server = s
	return ns
}

// SetOnItemIngested registers a post-ingest hook (e.g. to queue auto-translation for inbound newsletters).
func (n *NewsletterServer) SetOnItemIngested(fn func(sourceID string, inserted int)) {
	n.onIngested = fn
}

// Start runs the SMTP server until stopped.
func (n *NewsletterServer) Start() error {
	log.Printf("[smtp] newsletter inbound server listening on %s (domain=%s)", n.addr, n.domain)
	return n.server.ListenAndServe()
}

// Close shuts down the SMTP server gracefully.
func (n *NewsletterServer) Close() error {
	return n.server.Close()
}

// NewSession implements gosmtp.Backend with bounded concurrent sessions to protect 1C1G VPS RAM.
func (n *NewsletterServer) NewSession(_ *gosmtp.Conn) (gosmtp.Session, error) {
	select {
	case n.connSem <- struct{}{}:
		return &smtpSession{ns: n}, nil
	default:
		return nil, &gosmtp.SMTPError{
			Code:         421,
			EnhancedCode: gosmtp.EnhancedCode{4, 7, 0},
			Message:      "too many concurrent newsletter SMTP sessions, try again shortly",
		}
	}
}

type smtpSession struct {
	ns          *NewsletterServer
	from        string
	recipients  []string
	releaseOnce sync.Once
}

func (s *smtpSession) Mail(from string, _ *gosmtp.MailOptions) error {
	s.from = from
	return nil
}

func normalizeSMTPAddr(raw string) string {
	addr := strings.TrimSpace(raw)
	addr = strings.TrimPrefix(addr, "<")
	addr = strings.TrimSuffix(addr, ">")
	return strings.ToLower(strings.TrimSpace(addr))
}

func (s *smtpSession) Rcpt(to string, _ *gosmtp.RcptOptions) error {
	addr := normalizeSMTPAddr(to)
	src, err := s.ns.store.GetSourceByInboundAddress(context.Background(), addr)
	if err != nil || src == nil {
		return &gosmtp.SMTPError{
			Code:         550,
			EnhancedCode: gosmtp.EnhancedCode{5, 1, 1},
			Message:      "unknown newsletter recipient address",
		}
	}
	s.recipients = append(s.recipients, addr)
	return nil
}

func (s *smtpSession) Data(r io.Reader) error {
	raw, err := io.ReadAll(io.LimitReader(r, 10*1024*1024))
	if err != nil {
		return err
	}
	for _, rcpt := range s.recipients {
		if _, err := s.ns.IngestRawEmail(context.Background(), rcpt, raw); err != nil {
			log.Printf("[smtp] ingest failed for %s: %v", rcpt, err)
		}
	}
	return nil
}

func (s *smtpSession) Reset() {
	s.from = ""
	s.recipients = nil
}

func (s *smtpSession) Logout() error {
	s.releaseOnce.Do(func() {
		<-s.ns.connSem
	})
	return nil
}

// IngestRawEmail parses a raw RFC 5322 email (UTF-8, GBK, GB18030, ISO-8859-1, etc.)
// and persists it as an RSS item under the matching newsletter source.
func (n *NewsletterServer) IngestRawEmail(ctx context.Context, toAddress string, rawMIME []byte) (*db.Item, error) {
	addr := normalizeSMTPAddr(toAddress)
	src, err := n.store.GetSourceByInboundAddress(ctx, addr)
	if err != nil {
		return nil, err
	}
	if src == nil {
		return nil, errors.New("newsletter source not found for address: " + addr)
	}

	msg, err := mail.ReadMessage(bytes.NewReader(rawMIME))
	if err != nil {
		return nil, fmt.Errorf("parse mime message: %w", err)
	}

	dec := &mime.WordDecoder{
		CharsetReader: func(label string, input io.Reader) (io.Reader, error) {
			return charset.NewReaderLabel(label, input)
		},
	}

	subject := strings.TrimSpace(msg.Header.Get("Subject"))
	if decoded, err := dec.DecodeHeader(subject); err == nil && decoded != "" {
		subject = decoded
	}
	if subject == "" {
		subject = fmt.Sprintf("%s (%s)", src.Name, time.Now().Format("2006-01-02"))
	}

	fromHeader := strings.TrimSpace(msg.Header.Get("From"))
	author := fromHeader
	if parsedFrom, err := mail.ParseAddress(fromHeader); err == nil {
		if parsedFrom.Name != "" {
			if decoded, err := dec.DecodeHeader(parsedFrom.Name); err == nil && decoded != "" {
				author = decoded
			} else {
				author = parsedFrom.Name
			}
		} else {
			author = parsedFrom.Address
		}
	} else if decoded, err := dec.DecodeHeader(fromHeader); err == nil && decoded != "" {
		author = decoded
	}

	pubAt := time.Now().UTC()
	if dateStr := msg.Header.Get("Date"); dateStr != "" {
		if t, err := mail.ParseDate(dateStr); err == nil {
			pubAt = t.UTC()
		}
	}

	htmlBody, textBody := extractEmailBodies(msg.Header.Get("Content-Type"), msg.Header.Get("Content-Transfer-Encoding"), msg.Body)
	if htmlBody == "" && textBody != "" {
		htmlBody = "<pre style=\"white-space:pre-wrap;font-family:inherit\">" + escapeBasicHTML(textBody) + "</pre>"
	}
	if textBody == "" && htmlBody != "" {
		textBody = stripHTMLQuick(htmlBody)
	}

	summary := textBody
	if len([]rune(summary)) > 240 {
		summary = string([]rune(summary)[:240]) + "..."
	}

	guid := strings.TrimSpace(msg.Header.Get("Message-ID"))
	if guid == "" {
		guid = db.ComputeItemHash(subject, "", textBody)
	}

	item := db.Item{
		GUID:        guid,
		Title:       subject,
		Author:      author,
		Summary:     summary,
		ContentHTML: htmlBody,
		ContentText: textBody,
		PublishedAt: pubAt,
	}

	inserted, err := n.store.UpsertItems(ctx, src.ID, []db.Item{item})
	if err != nil {
		return nil, err
	}
	_ = n.store.RecordFetchResult(ctx, src.ID, "SMTP", "ok", "", "", "", 1, inserted, 0, src.PollIntervalSec, time.Now().UTC().Add(24*time.Hour))
	if inserted > 0 && n.onIngested != nil {
		n.onIngested(src.ID, inserted)
	}
	return &item, nil
}

const (
	maxMIMEPartDepth = 12
	maxMIMEPartCount = 64
	maxMIMEPartBytes = 8 * 1024 * 1024
)

func extractEmailBodies(contentType, transferEncoding string, body io.Reader) (htmlBody string, textBody string) {
	partsSeen := 0
	return extractEmailBodiesBounded(contentType, transferEncoding, body, 0, &partsSeen)
}

func extractEmailBodiesBounded(contentType, transferEncoding string, body io.Reader, depth int, partsSeen *int) (htmlBody string, textBody string) {
	if depth > maxMIMEPartDepth || *partsSeen >= maxMIMEPartCount {
		return "", ""
	}
	*partsSeen++
	if contentType == "" {
		contentType = "text/plain; charset=utf-8"
	}
	mediaType, params, err := mime.ParseMediaType(contentType)
	if err != nil {
		b, _ := io.ReadAll(io.LimitReader(body, maxMIMEPartBytes))
		return "", string(b)
	}

	if strings.HasPrefix(mediaType, "multipart/") {
		boundary := params["boundary"]
		if boundary == "" {
			b, _ := io.ReadAll(io.LimitReader(body, maxMIMEPartBytes))
			return "", string(b)
		}
		mr := multipart.NewReader(body, boundary)
		for *partsSeen < maxMIMEPartCount {
			part, err := mr.NextPart()
			if err != nil {
				break
			}
			partCT := part.Header.Get("Content-Type")
			partTE := part.Header.Get("Content-Transfer-Encoding")
			h, t := extractEmailBodiesBounded(partCT, partTE, part, depth+1, partsSeen)
			if h != "" && htmlBody == "" {
				htmlBody = h
			}
			if t != "" && textBody == "" {
				textBody = t
			}
			_ = part.Close()
			if htmlBody != "" && textBody != "" {
				break
			}
		}
		return htmlBody, textBody
	}

	decoded := decodeTransfer(io.LimitReader(body, maxMIMEPartBytes), transferEncoding)
	textStr := decodeCharsetToUTF8(decoded, params["charset"])
	switch {
	case strings.HasPrefix(mediaType, "text/html"):
		return textStr, ""
	case strings.HasPrefix(mediaType, "text/plain"):
		return "", textStr
	default:
		return "", ""
	}
}

func decodeCharsetToUTF8(data []byte, cs string) string {
	cs = strings.TrimSpace(cs)
	if cs == "" || strings.EqualFold(cs, "utf-8") || strings.EqualFold(cs, "utf8") || strings.EqualFold(cs, "us-ascii") {
		return string(data)
	}
	r, err := charset.NewReaderLabel(cs, bytes.NewReader(data))
	if err != nil {
		return string(data)
	}
	out, err := io.ReadAll(io.LimitReader(r, maxMIMEPartBytes))
	if err != nil {
		return string(data)
	}
	return string(out)
}

func decodeTransfer(r io.Reader, encoding string) []byte {
	switch strings.ToLower(strings.TrimSpace(encoding)) {
	case "base64":
		b, err := io.ReadAll(io.LimitReader(base64.NewDecoder(base64.StdEncoding, r), maxMIMEPartBytes))
		if err == nil {
			return b
		}
	case "quoted-printable":
		b, err := io.ReadAll(io.LimitReader(quotedprintable.NewReader(r), maxMIMEPartBytes))
		if err == nil {
			return b
		}
	}
	b, _ := io.ReadAll(io.LimitReader(r, maxMIMEPartBytes))
	return b
}

func escapeBasicHTML(s string) string {
	return strings.NewReplacer("&", "&amp;", "<", "&lt;", ">", "&gt;").Replace(s)
}
