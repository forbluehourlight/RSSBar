package ingest

import (
	"bytes"
	"compress/gzip"
	"context"
	"encoding/xml"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"path"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/PuerkitoBio/goquery"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/netutil"
	"github.com/mmcdole/gofeed"
	"golang.org/x/net/html"
	"golang.org/x/text/encoding/simplifiedchinese"
	"golang.org/x/text/transform"
)

var (
	relImgAttrRe      = regexp.MustCompile(`(?i)(<img\b[^>]*?\bsrc\s*=\s*["'])([^"']+)(["'])`)
	relLinkAttrRe     = regexp.MustCompile(`(?i)(<a\b[^>]*?\bhref\s*=\s*["'])([^"']+)(["'])`)
	xmlEncodingAttrRe = regexp.MustCompile(`(?i)<\?xml[^>]*encoding\s*=\s*["']([^"']+)["']`)
	bareAmpRe         = regexp.MustCompile(`&(?:[A-Za-z][A-Za-z0-9]{1,31}|#[0-9]{1,7}|#x[0-9A-Fa-f]{1,6});`)
)

// FeedCandidate describes an official RSS/Atom/JSON Feed discovered on a website via <link rel="alternate">.
type FeedCandidate struct {
	URL   string `json:"url"`
	Title string `json:"title,omitempty"`
	Type  string `json:"type,omitempty"` // rss | atom | json
}

// L0Result represents the output of an ultra-lightweight L0 protocol/sitemap fetch.
type L0Result struct {
	NotModified     bool
	StatusCode      int
	RetryAfterSec   int
	ETag            string
	LastModified    string
	Title           string
	Description     string
	SiteURL         string
	IconURL         string
	FeedType        string // rss | atom | json
	FeedVersion     string
	Strategy        string // native_feed | sitemap
	HasNewsMetadata bool   // true when sitemap contains Google News <news:news> items
	Items           []db.Item
}

// L0ProbeResult holds discovered native feeds or sitemaps on a website,
// plus optional pre-parsed direct feed/sitemap or prefetched HTML to avoid duplicate network downloads.
type L0ProbeResult struct {
	Title           string          `json:"title"`
	Description     string          `json:"description"`
	NativeFeeds     []string        `json:"native_feeds"`
	DiscoveredFeeds []FeedCandidate `json:"discovered_feeds,omitempty"`
	Sitemaps        []string        `json:"sitemaps"`
	DirectFeed      *L0Result       `json:"-"`
	DirectSitemap   *L0Result       `json:"-"`
	FetchedHTML     string          `json:"-"`
	FinalURL        string          `json:"-"`
	ContentType     string          `json:"-"`
	StatusCode      int             `json:"-"`
}

// L0Fetcher performs zero-browser conditional HTTP fetches with hardened transport timeouts,
// transient retry/backoff, Retry-After support, gzip decompression, and media/relative-URL normalization.
type L0Fetcher struct {
	client       *http.Client
	parser       *gofeed.Parser
	allowPrivate atomic.Bool
}

func NewL0Fetcher() *L0Fetcher {
	f := &L0Fetcher{
		parser: gofeed.NewParser(),
	}
	dialer := &net.Dialer{
		Timeout:   8 * time.Second,
		KeepAlive: 30 * time.Second,
	}
	transport := &http.Transport{
		Proxy:                 http.ProxyFromEnvironment,
		DialContext:           netutil.SafeDialContext(f.allowPrivate.Load, dialer),
		TLSHandshakeTimeout:   8 * time.Second,
		ResponseHeaderTimeout: 10 * time.Second,
		ExpectContinueTimeout: 2 * time.Second,
		MaxIdleConns:          128,
		MaxIdleConnsPerHost:   16,
		MaxConnsPerHost:       16,
		IdleConnTimeout:       90 * time.Second,
		ForceAttemptHTTP2:     true,
	}
	f.client = &http.Client{
		Timeout:       20 * time.Second,
		Transport:     transport,
		CheckRedirect: netutil.SafeCheckRedirect(5, f.allowPrivate.Load),
	}
	return f
}

// SetAllowPrivateNet permits loopback/private upstream fetches (for local tests or trusted LAN opt-in).
func (f *L0Fetcher) SetAllowPrivateNet(allow bool) {
	if f != nil {
		f.allowPrivate.Store(allow)
	}
}

func isTransientStatus(code int) bool {
	return code == http.StatusTooManyRequests ||
		code == http.StatusBadGateway ||
		code == http.StatusServiceUnavailable ||
		code == http.StatusGatewayTimeout
}

func parseRetryAfter(val string) time.Duration {
	val = strings.TrimSpace(val)
	if val == "" {
		return 0
	}
	if secs, err := strconv.Atoi(val); err == nil && secs > 0 {
		return time.Duration(secs) * time.Second
	}
	if t, err := http.ParseTime(val); err == nil {
		if d := time.Until(t); d > 0 {
			return d
		}
	}
	return 0
}

// doGet performs a conditional HTTP GET with up to 2 automatic retries on transient
// network resets and 429/502/503/504 responses, respecting short Retry-After delays.
func (f *L0Fetcher) doGet(ctx context.Context, targetURL, etag, lastMod string, headers map[string]string) (*http.Response, error) {
	if _, err := netutil.ValidateOutboundURL(targetURL, f.allowPrivate.Load()); err != nil {
		return nil, err
	}
	const maxAttempts = 3
	var lastResp *http.Response
	var lastErr error

	for attempt := 1; attempt <= maxAttempts; attempt++ {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, targetURL, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; RSSBar/1.0; +https://github.com/forbluehourlight/RSSBar)")
		req.Header.Set("Accept", "application/rss+xml, application/atom+xml, application/feed+json, application/xml, text/xml, text/html;q=0.9, */*;q=0.8")
		if etag != "" {
			req.Header.Set("If-None-Match", etag)
		}
		if lastMod != "" {
			req.Header.Set("If-Modified-Since", lastMod)
		}
		for k, v := range headers {
			req.Header.Set(k, v)
		}

		resp, err := f.client.Do(req)
		if err == nil && !isTransientStatus(resp.StatusCode) {
			return resp, nil
		}

		lastResp = resp
		lastErr = err

		if attempt == maxAttempts || ctx.Err() != nil {
			if lastResp != nil {
				return lastResp, nil
			}
			return nil, lastErr
		}

		// Close transient error response body before retrying.
		backoff := time.Duration(attempt) * 600 * time.Millisecond
		if resp != nil {
			if ra := parseRetryAfter(resp.Header.Get("Retry-After")); ra > 0 {
				if ra > 4*time.Second {
					// Long Retry-After: don't block the goroutine, let Scheduler back off cleanly.
					return resp, nil
				}
				backoff = ra
			}
			_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
			_ = resp.Body.Close()
		}

		select {
		case <-time.After(backoff):
		case <-ctx.Done():
			return nil, ctx.Err()
		}
	}
	return lastResp, lastErr
}

func readBodyMaybeGzip(resp *http.Response, rawURL string, limit int64) ([]byte, error) {
	data, err := io.ReadAll(io.LimitReader(resp.Body, limit))
	if err != nil {
		return nil, err
	}
	ct := strings.ToLower(resp.Header.Get("Content-Type"))
	isGzMagic := len(data) >= 2 && data[0] == 0x1f && data[1] == 0x8b
	if isGzMagic || strings.HasSuffix(strings.ToLower(rawURL), ".gz") || strings.Contains(ct, "gzip") {
		if gz, err := gzip.NewReader(bytes.NewReader(data)); err == nil {
			defer gz.Close()
			if unz, err := io.ReadAll(io.LimitReader(gz, limit*2)); err == nil {
				return unz, nil
			}
		}
	}
	return data, nil
}

// FetchNativeFeed fetches and parses a native RSS/Atom/JSON Feed using conditional HTTP.
func (f *L0Fetcher) FetchNativeFeed(ctx context.Context, feedURL, etag, lastMod string, headers map[string]string) (*L0Result, error) {
	resp, err := f.doGet(ctx, feedURL, etag, lastMod, headers)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	res := &L0Result{
		StatusCode:   resp.StatusCode,
		ETag:         resp.Header.Get("ETag"),
		LastModified: resp.Header.Get("Last-Modified"),
		Strategy:     "native_feed",
	}
	if resp.StatusCode == http.StatusNotModified {
		res.NotModified = true
		return res, nil
	}
	if resp.StatusCode >= 400 {
		if ra := parseRetryAfter(resp.Header.Get("Retry-After")); ra > 0 {
			res.RetryAfterSec = int(ra.Seconds())
		}
		return res, fmt.Errorf("L0 feed HTTP %d", resp.StatusCode)
	}
	body, err := readBodyMaybeGzip(resp, feedURL, 8*1024*1024)
	if err != nil {
		return res, err
	}
	// Strip UTF-8 BOM and leading whitespace so dirty feeds parse cleanly.
	body = bytes.TrimLeft(bytes.TrimPrefix(body, []byte{0xEF, 0xBB, 0xBF}), " \t\r\n")

	var finalURL *url.URL
	if resp.Request != nil && resp.Request.URL != nil {
		finalURL = resp.Request.URL
	}
	parsedRes, err := f.parseNativeFeedBytes(body, feedURL, finalURL)
	if err != nil {
		return res, err
	}
	parsedRes.StatusCode = res.StatusCode
	parsedRes.ETag = res.ETag
	parsedRes.LastModified = res.LastModified
	return parsedRes, nil
}

func normalizeFeedEncodingAndEntities(body []byte) []byte {
	body = bytes.TrimLeft(bytes.TrimPrefix(body, []byte{0xEF, 0xBB, 0xBF}), " \t\r\n")
	if len(body) == 0 {
		return body
	}
	head := body[:min(len(body), 256)]
	if m := xmlEncodingAttrRe.FindSubmatch(head); len(m) == 2 {
		enc := strings.ToLower(strings.TrimSpace(string(m[1])))
		if enc == "gbk" || enc == "gb2312" || enc == "gb18030" {
			if decoded, _, err := transform.Bytes(simplifiedchinese.GB18030.NewDecoder(), body); err == nil && len(decoded) > 0 {
				// Replace declared charset with UTF-8 so XML parser doesn't reject converted bytes.
				body = xmlEncodingAttrRe.ReplaceAllFunc(decoded, func(decl []byte) []byte {
					return bytes.Replace(decl, m[1], []byte("UTF-8"), 1)
				})
			}
		}
	}
	return body
}

// escapeBareXMLAmps fixes sloppy third-party RSS feeds containing raw '&' outside CDATA/entities.
func escapeBareXMLAmps(body []byte) []byte {
	s := string(body)
	var b strings.Builder
	b.Grow(len(s) + 64)
	for i := 0; i < len(s); {
		if strings.HasPrefix(s[i:], "<![CDATA[") {
			end := strings.Index(s[i+9:], "]]>")
			if end >= 0 {
				chunkEnd := i + 9 + end + 3
				b.WriteString(s[i:chunkEnd])
				i = chunkEnd
				continue
			}
			b.WriteString(s[i:])
			break
		}
		if s[i] == '&' {
			rest := s[i:]
			if loc := bareAmpRe.FindStringIndex(rest); loc != nil && loc[0] == 0 {
				b.WriteString(rest[:loc[1]])
				i += loc[1]
				continue
			}
			b.WriteString("&amp;")
			i++
			continue
		}
		b.WriteByte(s[i])
		i++
	}
	return []byte(b.String())
}

func (f *L0Fetcher) parseNativeFeedBytes(body []byte, feedURL string, finalURL *url.URL) (*L0Result, error) {
	body = normalizeFeedEncodingAndEntities(body)
	parsed, err := f.parser.Parse(bytes.NewReader(body))
	if err != nil && bytes.HasPrefix(body, []byte("<")) {
		// Retry once after escaping bare '&' entities (common in legacy/third-party RSS feeds).
		fixed := escapeBareXMLAmps(body)
		if p2, err2 := f.parser.Parse(bytes.NewReader(fixed)); err2 == nil {
			parsed, err = p2, nil
		}
	}
	if err != nil {
		return nil, fmt.Errorf("parse native feed: %w", err)
	}
	res := &L0Result{
		StatusCode:  http.StatusOK,
		Strategy:    "native_feed",
		FeedType:    strings.ToLower(strings.TrimSpace(parsed.FeedType)),
		FeedVersion: strings.TrimSpace(parsed.FeedVersion),
	}
	baseURL, _ := url.Parse(feedURL)
	if finalURL != nil {
		baseURL = finalURL
	}
	res.Title = strings.TrimSpace(parsed.Title)
	res.Description = strings.TrimSpace(parsed.Description)
	res.SiteURL = strings.TrimSpace(parsed.Link)
	if res.SiteURL != "" && baseURL != nil {
		res.SiteURL = resolveURL(baseURL, res.SiteURL)
	}
	if parsed.Image != nil && strings.TrimSpace(parsed.Image.URL) != "" {
		res.IconURL = strings.TrimSpace(parsed.Image.URL)
		if baseURL != nil {
			res.IconURL = resolveURL(baseURL, res.IconURL)
		}
	}
	itemBase := baseURL
	if su, err := url.Parse(res.SiteURL); err == nil && su.Host != "" {
		itemBase = su
	}

	now := time.Now().UTC()
	items := make([]db.Item, 0, len(parsed.Items))
	for idx, gi := range parsed.Items {
		pub := now.Add(-time.Duration(idx) * time.Second)
		if gi.PublishedParsed != nil {
			pub = gi.PublishedParsed.UTC()
		} else if gi.UpdatedParsed != nil {
			pub = gi.UpdatedParsed.UTC()
		}
		author := ""
		if gi.Author != nil {
			author = gi.Author.Name
		} else if len(gi.Authors) > 0 {
			author = gi.Authors[0].Name
		}
		img := ""
		if gi.Image != nil {
			img = gi.Image.URL
		}
		if img == "" {
			img = extractMediaExtensionImage(gi)
		}
		encURL, encType := "", ""
		if len(gi.Enclosures) > 0 {
			encURL = gi.Enclosures[0].URL
			encType = gi.Enclosures[0].Type
		}
		itemLink := strings.TrimSpace(gi.Link)
		if itemLink != "" && itemBase != nil {
			itemLink = resolveURL(itemBase, itemLink)
		}
		if img != "" && itemBase != nil {
			img = resolveURL(itemBase, img)
		}
		contentHTML := gi.Content
		if contentHTML == "" {
			contentHTML = gi.Description
		}
		if contentHTML != "" && itemBase != nil {
			contentHTML = absolutizeHTMLURLs(contentHTML, itemBase)
		}
		items = append(items, db.Item{
			GUID:          gi.GUID,
			CanonicalURL:  itemLink,
			Title:         strings.TrimSpace(gi.Title),
			Author:        strings.TrimSpace(author),
			Summary:       strings.TrimSpace(gi.Description),
			ContentHTML:   contentHTML,
			ContentText:   stripHTMLQuick(contentHTML),
			ImageURL:      img,
			EnclosureURL:  encURL,
			EnclosureType: encType,
			Categories:    gi.Categories,
			PublishedAt:   pub,
		})
	}
	res.Items = items
	return res, nil
}

func extractMediaExtensionImage(gi *gofeed.Item) string {
	if gi == nil || gi.Extensions == nil {
		return ""
	}
	mediaExt, ok := gi.Extensions["media"]
	if !ok {
		return ""
	}
	for _, key := range []string{"thumbnail", "content"} {
		for _, ext := range mediaExt[key] {
			if u := strings.TrimSpace(ext.Attrs["url"]); u != "" {
				return u
			}
		}
	}
	return ""
}

func absolutizeHTMLURLs(htmlStr string, base *url.URL) string {
	if base == nil || htmlStr == "" {
		return htmlStr
	}
	rewrite := func(re *regexp.Regexp, s string) string {
		return re.ReplaceAllStringFunc(s, func(m string) string {
			parts := re.FindStringSubmatch(m)
			if len(parts) != 4 {
				return m
			}
			raw := strings.TrimSpace(parts[2])
			if raw == "" || strings.HasPrefix(raw, "http://") || strings.HasPrefix(raw, "https://") || strings.HasPrefix(raw, "data:") || strings.HasPrefix(raw, "#") || strings.HasPrefix(raw, "mailto:") {
				return m
			}
			abs := resolveURL(base, raw)
			if abs == "" {
				return m
			}
			return parts[1] + abs + parts[3]
		})
	}
	return rewrite(relLinkAttrRe, rewrite(relImgAttrRe, htmlStr))
}

// --- Google News Sitemap & Standard Sitemap XML ---

type xmlURLSet struct {
	URLs []xmlSitemapURL `xml:"url"`
}

type xmlSitemapURL struct {
	Loc     string          `xml:"loc"`
	LastMod string          `xml:"lastmod"`
	News    *xmlSitemapNews `xml:"news"`
}

type xmlSitemapNews struct {
	Title           string `xml:"title"`
	PublicationDate string `xml:"publication_date"`
	Keywords        string `xml:"keywords"`
	Publication     *struct {
		Name string `xml:"name"`
	} `xml:"publication"`
}

type xmlSitemapIndex struct {
	Sitemaps []struct {
		Loc     string `xml:"loc"`
		LastMod string `xml:"lastmod"`
	} `xml:"sitemap"`
}

// FetchSitemap fetches a Google News Sitemap or standard Sitemap XML (including .xml.gz)
// and converts entries into RSS items.
func (f *L0Fetcher) FetchSitemap(ctx context.Context, sitemapURL, etag, lastMod string, headers map[string]string, maxItems int) (*L0Result, error) {
	return f.fetchSitemapDepth(ctx, sitemapURL, etag, lastMod, headers, maxItems, 0)
}

func (f *L0Fetcher) fetchSitemapDepth(ctx context.Context, sitemapURL, etag, lastMod string, headers map[string]string, maxItems, depth int) (*L0Result, error) {
	if maxItems <= 0 {
		maxItems = 30
	}
	resp, err := f.doGet(ctx, sitemapURL, etag, lastMod, headers)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	res := &L0Result{
		StatusCode:   resp.StatusCode,
		ETag:         resp.Header.Get("ETag"),
		LastModified: resp.Header.Get("Last-Modified"),
		Strategy:     "sitemap",
	}
	if resp.StatusCode == http.StatusNotModified {
		res.NotModified = true
		return res, nil
	}
	if resp.StatusCode >= 400 {
		if ra := parseRetryAfter(resp.Header.Get("Retry-After")); ra > 0 {
			res.RetryAfterSec = int(ra.Seconds())
		}
		return res, fmt.Errorf("L0 sitemap HTTP %d", resp.StatusCode)
	}
	body, err := readBodyMaybeGzip(resp, sitemapURL, 8*1024*1024)
	if err != nil {
		return res, err
	}
	body = bytes.TrimLeft(bytes.TrimPrefix(body, []byte{0xEF, 0xBB, 0xBF}), " \t\r\n")
	parsedRes, err := f.parseSitemapBytesDepth(ctx, body, sitemapURL, headers, maxItems, depth)
	if err != nil {
		return res, err
	}
	parsedRes.StatusCode = res.StatusCode
	parsedRes.ETag = res.ETag
	parsedRes.LastModified = res.LastModified
	return parsedRes, nil
}

func (f *L0Fetcher) parseSitemapBytes(ctx context.Context, body []byte, sitemapURL string, headers map[string]string, maxItems int) (*L0Result, error) {
	return f.parseSitemapBytesDepth(ctx, body, sitemapURL, headers, maxItems, 0)
}

func (f *L0Fetcher) parseSitemapBytesDepth(ctx context.Context, body []byte, sitemapURL string, headers map[string]string, maxItems, depth int) (*L0Result, error) {
	if maxItems <= 0 {
		maxItems = 30
	}
	body = bytes.TrimLeft(bytes.TrimPrefix(body, []byte{0xEF, 0xBB, 0xBF}), " \t\r\n")

	// If it's a sitemap index, follow the most recent/news child sitemap up to depth 2,
	// stripping sensitive auth/cookie headers if the child sitemap is on another origin.
	if bytes.Contains(body, []byte("<sitemapindex")) {
		if depth >= 2 {
			return &L0Result{StatusCode: http.StatusOK, Strategy: "sitemap"}, fmt.Errorf("sitemapindex recursion depth exceeded")
		}
		var idx xmlSitemapIndex
		if err := xml.Unmarshal(body, &idx); err == nil && len(idx.Sitemaps) > 0 {
			chosen := strings.TrimSpace(idx.Sitemaps[0].Loc)
			for _, sm := range idx.Sitemaps {
				low := strings.ToLower(sm.Loc)
				if strings.Contains(low, "news") || strings.Contains(low, "post") || strings.Contains(low, "article") {
					chosen = strings.TrimSpace(sm.Loc)
					break
				}
			}
			if chosen != "" && chosen != sitemapURL {
				childHeaders := headers
				parentU, err1 := url.Parse(sitemapURL)
				childU, err2 := url.Parse(chosen)
				if err1 != nil || err2 != nil || !netutil.SameOrigin(parentU, childU) {
					childHeaders = netutil.StripSensitiveHeadersMap(headers)
				}
				return f.fetchSitemapDepth(ctx, chosen, "", "", childHeaders, maxItems, depth+1)
			}
		}
	}

	res := &L0Result{
		StatusCode: http.StatusOK,
		Strategy:   "sitemap",
	}
	var us xmlURLSet
	if err := xml.Unmarshal(body, &us); err != nil {
		return res, fmt.Errorf("parse sitemap xml: %w", err)
	}
	if len(us.URLs) == 0 {
		return res, fmt.Errorf("sitemap contains no url entries")
	}

	now := time.Now().UTC()
	newsCount := 0
	items := make([]db.Item, 0, min(len(us.URLs), maxItems))
	for idx, entry := range us.URLs {
		loc := strings.TrimSpace(entry.Loc)
		if loc == "" {
			continue
		}
		title := ""
		author := ""
		var pub time.Time
		var cats []string
		if entry.News != nil {
			title = strings.TrimSpace(entry.News.Title)
			if title != "" {
				newsCount++
			}
			pub = parseFlexTime(entry.News.PublicationDate)
			if entry.News.Publication != nil {
				author = strings.TrimSpace(entry.News.Publication.Name)
			}
			if entry.News.Keywords != "" {
				for _, kw := range strings.Split(entry.News.Keywords, ",") {
					if t := strings.TrimSpace(kw); t != "" {
						cats = append(cats, t)
					}
				}
			}
		}
		if pub.IsZero() && entry.LastMod != "" {
			pub = parseFlexTime(entry.LastMod)
		}
		if pub.IsZero() {
			pub = now.Add(-time.Duration(idx) * time.Second)
		}
		if title == "" {
			title = humanizeSlugFromURL(loc)
		}
		items = append(items, db.Item{
			GUID:         loc,
			CanonicalURL: loc,
			Title:        title,
			Author:       author,
			Categories:   cats,
			PublishedAt:  pub,
		})
		if len(items) >= maxItems {
			break
		}
	}
	res.HasNewsMetadata = newsCount > 0
	if u, err := url.Parse(sitemapURL); err == nil {
		res.SiteURL = u.Scheme + "://" + u.Host
		res.Title = u.Host + " (Sitemap)"
	}
	res.Items = items
	return res, nil
}

// ProbeWebsite inspects HTML <link rel="alternate"> tags, robots.txt News Sitemaps,
// and well-known feed paths concurrently (preserving full discovery of both feeds & sitemaps).
func (f *L0Fetcher) ProbeWebsite(ctx context.Context, targetURL string) (*L0ProbeResult, error) {
	return f.probeWebsite(ctx, targetURL, false, nil)
}

// ProbeWebsiteFast optimizes one-click Discover latency:
// - Direct RSS/Atom/JSON/Sitemap URLs are parsed in-memory immediately (zero 2nd HTTP fetch, zero robots.txt wait)
// - HTML <link rel="alternate"> feeds cancel slow robots.txt immediately and prioritize primary feeds over comment feeds
// - Well-known feed probes cancel early as soon as one valid feed responds
// - Clean HTTP 200 HTML bodies are returned as FetchedHTML so L1 Worker skips redundant re-downloads
func (f *L0Fetcher) ProbeWebsiteFast(ctx context.Context, targetURL string) (*L0ProbeResult, error) {
	return f.probeWebsite(ctx, targetURL, true, nil)
}

// ProbeWebsiteFastWithHeaders behaves like ProbeWebsiteFast while forwarding optional auth/custom headers.
func (f *L0Fetcher) ProbeWebsiteFastWithHeaders(ctx context.Context, targetURL string, headers map[string]string) (*L0ProbeResult, error) {
	return f.probeWebsite(ctx, targetURL, true, headers)
}

func feedCandidateTypeFromMIME(mimeType string) string {
	low := strings.ToLower(mimeType)
	switch {
	case strings.Contains(low, "atom"):
		return "atom"
	case strings.Contains(low, "json"):
		return "json"
	default:
		return "rss"
	}
}

func (f *L0Fetcher) probeWebsite(ctx context.Context, targetURL string, fastMode bool, headers map[string]string) (*L0ProbeResult, error) {
	out := &L0ProbeResult{}
	baseURL, err := url.Parse(targetURL)
	if err != nil {
		return out, err
	}

	// 1. Fetch target page AND robots.txt concurrently.
	// In fastMode, robots.txt is capped tightly and cancelled immediately if a direct feed or <link> feed is found!
	var mu sync.Mutex
	var robotsWG sync.WaitGroup
	robotsTimeout := 2500 * time.Millisecond
	if fastMode {
		robotsTimeout = 900 * time.Millisecond
	}
	robotsCtx, robotsCancel := context.WithTimeout(ctx, robotsTimeout)
	defer robotsCancel()

	robotsURL := fmt.Sprintf("%s://%s/robots.txt", baseURL.Scheme, baseURL.Host)
	robotsWG.Add(1)
	go func(rURL string) {
		defer robotsWG.Done()
		rResp, err := f.doGet(robotsCtx, rURL, "", "", nil)
		if err != nil {
			return
		}
		defer rResp.Body.Close()
		if rResp.StatusCode != http.StatusOK {
			return
		}
		raw, _ := io.ReadAll(io.LimitReader(rResp.Body, 256*1024))
		seenSM := map[string]bool{}
		for _, line := range strings.Split(string(raw), "\n") {
			trimmed := strings.TrimSpace(line)
			if len(trimmed) > 8 && strings.EqualFold(trimmed[:8], "sitemap:") {
				sm := strings.TrimSpace(trimmed[8:])
				if sm != "" && !seenSM[sm] {
					seenSM[sm] = true
					mu.Lock()
					out.Sitemaps = append(out.Sitemaps, sm)
					mu.Unlock()
				}
			}
		}
	}(robotsURL)

	resp, err := f.doGet(ctx, targetURL, "", "", headers)
	if err == nil {
		defer resp.Body.Close()
		out.StatusCode = resp.StatusCode
		var finalURL *url.URL
		if resp.Request != nil && resp.Request.URL != nil {
			baseURL = resp.Request.URL
			finalURL = resp.Request.URL
		}
		ct := strings.ToLower(resp.Header.Get("Content-Type"))
		body, _ := readBodyMaybeGzip(resp, targetURL, 4*1024*1024)
		head := bytes.TrimLeft(bytes.TrimPrefix(body[:min(len(body), 512)], []byte{0xEF, 0xBB, 0xBF}), " \t\r\n")

		// Fast-path A: targetURL itself is already a native RSS/Atom/JSON Feed!
		if resp.StatusCode < 400 && (strings.Contains(ct, "rss") || strings.Contains(ct, "atom") || strings.Contains(ct, "feed+json") ||
			bytes.Contains(head, []byte("<rss")) || bytes.Contains(head, []byte("<rdf:RDF")) || bytes.Contains(head, []byte("<feed")) || bytes.Contains(head, []byte("jsonfeed.org"))) {
			mu.Lock()
			out.NativeFeeds = append(out.NativeFeeds, targetURL)
			mu.Unlock()
			if parsed, pErr := f.parseNativeFeedBytes(body, targetURL, finalURL); pErr == nil {
				parsed.ETag = resp.Header.Get("ETag")
				parsed.LastModified = resp.Header.Get("Last-Modified")
				out.DirectFeed = parsed
				out.Title = parsed.Title
				out.Description = parsed.Description
				mu.Lock()
				out.DiscoveredFeeds = append(out.DiscoveredFeeds, FeedCandidate{
					URL:   targetURL,
					Title: parsed.Title,
					Type:  parsed.FeedType,
				})
				mu.Unlock()
			}
			if fastMode {
				robotsCancel()
			}
			robotsWG.Wait()
			return out, nil
		}

		// Fast-path B: targetURL itself is already a Sitemap XML!
		if resp.StatusCode < 400 && (bytes.Contains(head, []byte("<urlset")) || bytes.Contains(head, []byte("<sitemapindex"))) {
			mu.Lock()
			out.Sitemaps = append(out.Sitemaps, targetURL)
			mu.Unlock()
			if parsed, pErr := f.parseSitemapBytes(ctx, body, targetURL, nil, 25); pErr == nil && len(parsed.Items) > 0 {
				parsed.ETag = resp.Header.Get("ETag")
				parsed.LastModified = resp.Header.Get("Last-Modified")
				out.DirectSitemap = parsed
				out.Title = parsed.Title
			}
			if fastMode {
				robotsCancel()
			}
			robotsWG.Wait()
			return out, nil
		}

		// Keep clean HTTP 200 HTML (up to 1.5MB) for zero-double-fetch L1 handoff if no native feed is found.
		if resp.StatusCode == http.StatusOK && len(body) > 256 && len(body) <= 1536*1024 &&
			(strings.Contains(ct, "html") || strings.Contains(ct, "json") || bytes.Contains(head, []byte("<html")) || bytes.Contains(head, []byte("<!doctype"))) {
			out.FetchedHTML = string(body)
			out.ContentType = resp.Header.Get("Content-Type")
			if finalURL != nil {
				out.FinalURL = finalURL.String()
			} else {
				out.FinalURL = targetURL
			}
		}

		doc, err := goquery.NewDocumentFromReader(bytes.NewReader(body))
		if err == nil {
			out.Title = strings.TrimSpace(doc.Find("title").First().Text())
			if desc, ok := doc.Find(`meta[name="description"]`).Attr("content"); ok {
				out.Description = strings.TrimSpace(desc)
			}
			seen := map[string]bool{}
			var primaryFeeds []FeedCandidate
			var secondaryFeeds []FeedCandidate
			doc.Find(`link[rel~="alternate"]`).Each(func(_ int, sel *goquery.Selection) {
				t := strings.ToLower(sel.AttrOr("type", ""))
				href := strings.TrimSpace(sel.AttrOr("href", ""))
				if href == "" {
					return
				}
				if strings.Contains(t, "rss") || strings.Contains(t, "atom") || strings.Contains(t, "feed+json") {
					if abs := resolveURL(baseURL, href); abs != "" && !seen[abs] {
						seen[abs] = true
						titleAttr := strings.TrimSpace(sel.AttrOr("title", ""))
						cand := FeedCandidate{
							URL:   abs,
							Title: titleAttr,
							Type:  feedCandidateTypeFromMIME(t),
						}
						lowAbs := strings.ToLower(abs)
						lowTitle := strings.ToLower(titleAttr)
						if strings.Contains(lowAbs, "comment") || strings.Contains(lowTitle, "comment") {
							secondaryFeeds = append(secondaryFeeds, cand)
						} else {
							primaryFeeds = append(primaryFeeds, cand)
						}
					}
				}
			})
			if len(primaryFeeds) > 0 || len(secondaryFeeds) > 0 {
				mu.Lock()
				for _, c := range primaryFeeds {
					out.NativeFeeds = append(out.NativeFeeds, c.URL)
					out.DiscoveredFeeds = append(out.DiscoveredFeeds, c)
				}
				for _, c := range secondaryFeeds {
					out.NativeFeeds = append(out.NativeFeeds, c.URL)
					out.DiscoveredFeeds = append(out.DiscoveredFeeds, c)
				}
				mu.Unlock()
			}
		}
	}

	if fastMode && len(out.NativeFeeds) > 0 {
		// Native feed already discovered via <link rel="alternate">: cancel robots.txt immediately!
		robotsCancel()
		robotsWG.Wait()
		return out, nil
	}

	if fastMode {
		// robots.txt already ran concurrently during the main page fetch; allow at most a short 250ms grace window.
		doneRobots := make(chan struct{})
		go func() {
			robotsWG.Wait()
			close(doneRobots)
		}()
		select {
		case <-doneRobots:
		case <-time.After(250 * time.Millisecond):
			robotsCancel()
			<-doneRobots
		}
	} else {
		robotsWG.Wait()
	}
	if len(out.NativeFeeds) > 0 {
		return out, nil
	}

	// 2. Parallel well-known feed path probes with early-cancel on first valid feed hit
	// (only for site root URLs so sub-pages like /papers aren't hijacked by root feed).
	if baseURL.Path == "" || baseURL.Path == "/" {
		probeCtx, probeCancel := context.WithTimeout(ctx, 1800*time.Millisecond)
		defer probeCancel()

		var wg sync.WaitGroup
		for _, suffix := range []string{"/feed", "/rss.xml", "/atom.xml", "/index.xml"} {
			cand := fmt.Sprintf("%s://%s%s", baseURL.Scheme, baseURL.Host, suffix)
			wg.Add(1)
			go func(u string) {
				defer wg.Done()
				pResp, err := f.doGet(probeCtx, u, "", "", nil)
				if err != nil {
					return
				}
				defer pResp.Body.Close()
				if pResp.StatusCode != http.StatusOK {
					return
				}
				ct := strings.ToLower(pResp.Header.Get("Content-Type"))
				buf, _ := io.ReadAll(io.LimitReader(pResp.Body, 1024))
				if strings.Contains(ct, "rss") || strings.Contains(ct, "atom") || strings.Contains(ct, "feed+json") ||
					bytes.Contains(buf, []byte("<rss")) || bytes.Contains(buf, []byte("<feed")) {
					mu.Lock()
					out.NativeFeeds = append(out.NativeFeeds, u)
					out.DiscoveredFeeds = append(out.DiscoveredFeeds, FeedCandidate{
						URL:   u,
						Title: out.Title,
						Type:  feedCandidateTypeFromMIME(ct),
					})
					mu.Unlock()
					if fastMode {
						probeCancel()
					}
				}
			}(cand)
		}
		wg.Wait()
	}

	return out, nil
}

func resolveURL(base *url.URL, ref string) string {
	u, err := url.Parse(ref)
	if err != nil {
		return ""
	}
	return base.ResolveReference(u).String()
}

func parseFlexTime(raw string) time.Time {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return time.Time{}
	}
	layouts := []string{
		time.RFC3339,
		time.RFC3339Nano,
		time.RFC1123Z,
		time.RFC1123,
		"2006-01-02T15:04:05-07:00",
		"2006-01-02T15:04:05Z",
		"2006-01-02 15:04:05",
		"2006-01-02",
	}
	for _, layout := range layouts {
		if t, err := time.Parse(layout, raw); err == nil {
			return t.UTC()
		}
	}
	return time.Time{}
}

func humanizeSlugFromURL(raw string) string {
	u, err := url.Parse(raw)
	if err != nil {
		return raw
	}
	base := path.Base(strings.TrimRight(u.Path, "/"))
	if base == "" || base == "/" || base == "." {
		return u.Host
	}
	base = strings.TrimSuffix(base, path.Ext(base))
	base = strings.NewReplacer("-", " ", "_", " ").Replace(base)
	return strings.TrimSpace(base)
}

// stripHTMLQuick strips HTML tags and collapses whitespace using a streaming tokenizer
// without allocating a full DOM tree (20x-50x faster than goquery per item).
func stripHTMLQuick(s string) string {
	if s == "" {
		return ""
	}
	if !strings.ContainsAny(s, "<&") {
		return strings.TrimSpace(strings.Join(strings.Fields(s), " "))
	}
	z := html.NewTokenizer(strings.NewReader(s))
	var b strings.Builder
	b.Grow(min(len(s), 4096))
	skipDepth := 0
	for {
		tt := z.Next()
		switch tt {
		case html.ErrorToken:
			return strings.TrimSpace(strings.Join(strings.Fields(b.String()), " "))
		case html.StartTagToken:
			tn, _ := z.TagName()
			if bytes.EqualFold(tn, []byte("script")) || bytes.EqualFold(tn, []byte("style")) {
				skipDepth++
			}
		case html.EndTagToken:
			tn, _ := z.TagName()
			if (bytes.EqualFold(tn, []byte("script")) || bytes.EqualFold(tn, []byte("style"))) && skipDepth > 0 {
				skipDepth--
			}
		case html.TextToken:
			if skipDepth == 0 {
				b.Write(z.Text())
				b.WriteByte(' ')
			}
		}
	}
}
