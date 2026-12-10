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
	"time"

	gosmtp "github.com/emersion/go-smtp"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
)

// NewsletterServer runs a lightweight built-in inbound SMTP server
// that converts incoming Newsletter emails directly into RSS items.
type NewsletterServer struct {
	store  *db.Store
	addr   string
	domain string
	server *gosmtp.Server
}

func NewNewsletterServer(store *db.Store, addr, domain string) *NewsletterServer {
	ns := &NewsletterServer{
		store:  store,
		addr:   addr,
		domain: strings.ToLower(strings.TrimSpace(domain)),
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

// Start runs the SMTP server until stopped.
func (n *NewsletterServer) Start() error {
	log.Printf("[smtp] newsletter inbound server listening on %s (domain=%s)", n.addr, n.domain)
	return n.server.ListenAndServe()
}

// Close shuts down the SMTP server gracefully.
func (n *NewsletterServer) Close() error {
	return n.server.Close()
}

// NewSession implements gosmtp.Backend.
func (n *NewsletterServer) NewSession(_ *gosmtp.Conn) (gosmtp.Session, error) {
	return &smtpSession{ns: n}, nil
}

type smtpSession struct {
	ns         *NewsletterServer
	from       string
	recipients []string
}

func (s *smtpSession) Mail(from string, _ *gosmtp.MailOptions) error {
	s.from = from
	return nil
}

func (s *smtpSession) Rcpt(to string, _ *gosmtp.RcptOptions) error {
	addr := strings.ToLower(strings.TrimSpace(to))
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
	return nil
}

// IngestRawEmail parses a raw RFC 5322 email and persists it as an RSS item
// under the matching newsletter source. Usable by SMTP, HTTP test endpoints, or IMAP bridges.
func (n *NewsletterServer) IngestRawEmail(ctx context.Context, toAddress string, rawMIME []byte) (*db.Item, error) {
	src, err := n.store.GetSourceByInboundAddress(ctx, toAddress)
	if err != nil {
		return nil, err
	}
	if src == nil {
		return nil, errors.New("newsletter source not found for address: " + toAddress)
	}

	msg, err := mail.ReadMessage(bytes.NewReader(rawMIME))
	if err != nil {
		return nil, fmt.Errorf("parse mime message: %w", err)
	}

	dec := new(mime.WordDecoder)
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
	return &item, nil
}

func extractEmailBodies(contentType, transferEncoding string, body io.Reader) (htmlBody string, textBody string) {
	if contentType == "" {
		contentType = "text/plain; charset=utf-8"
	}
	mediaType, params, err := mime.ParseMediaType(contentType)
	if err != nil {
		b, _ := io.ReadAll(body)
		return "", string(b)
	}

	if strings.HasPrefix(mediaType, "multipart/") {
		boundary := params["boundary"]
		if boundary == "" {
			b, _ := io.ReadAll(body)
			return "", string(b)
		}
		mr := multipart.NewReader(body, boundary)
		for {
			part, err := mr.NextPart()
			if err != nil {
				break
			}
			partCT := part.Header.Get("Content-Type")
			partTE := part.Header.Get("Content-Transfer-Encoding")
			h, t := extractEmailBodies(partCT, partTE, part)
			if h != "" && htmlBody == "" {
				htmlBody = h
			}
			if t != "" && textBody == "" {
				textBody = t
			}
			_ = part.Close()
		}
		return htmlBody, textBody
	}

	decoded := decodeTransfer(body, transferEncoding)
	switch {
	case strings.HasPrefix(mediaType, "text/html"):
		return string(decoded), ""
	case strings.HasPrefix(mediaType, "text/plain"):
		return "", string(decoded)
	default:
		return "", ""
	}
}

func decodeTransfer(r io.Reader, encoding string) []byte {
	switch strings.ToLower(strings.TrimSpace(encoding)) {
	case "base64":
		b, err := io.ReadAll(base64.NewDecoder(base64.StdEncoding, r))
		if err == nil {
			return b
		}
	case "quoted-printable":
		b, err := io.ReadAll(quotedprintable.NewReader(r))
		if err == nil {
			return b
		}
	}
	b, _ := io.ReadAll(r)
	return b
}

func escapeBasicHTML(s string) string {
	return strings.NewReplacer("&", "&amp;", "<", "&lt;", ">", "&gt;").Replace(s)
}
