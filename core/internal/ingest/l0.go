package ingest

import (
	"bytes"
	"compress/gzip"
	"context"
	"encoding/xml"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"path"
	"strings"
	"time"

	"github.com/PuerkitoBio/goquery"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/mmcdole/gofeed"
)

// L0Result represents the output of an ultra-lightweight L0 protocol/sitemap fetch.
type L0Result struct {
	NotModified  bool
	StatusCode   int
	ETag         string
	LastModified string
	Title        string
	Description  string
	SiteURL      string
	Strategy     string // native_feed | sitemap
	Items        []db.Item
}

// L0ProbeResult holds discovered native feeds or sitemaps on a website.
type L0ProbeResult struct {
	Title       string   `json:"title"`
	Description string   `json:"description"`
	NativeFeeds []string `json:"native_feeds"`
	Sitemaps    []string `json:"sitemaps"`
}

// L0Fetcher performs zero-browser conditional HTTP fetches for native RSS/Atom/JSON Feeds
// and Google News Sitemap / standard Sitemap XML (including .xml.gz) endpoints.
type L0Fetcher struct {
	client *http.Client
	parser *gofeed.Parser
}

func NewL0Fetcher() *L0Fetcher {
	return &L0Fetcher{
		client: &http.Client{
			Timeout: 18 * time.Second,
		},
		parser: gofeed.NewParser(),
	}
}

func (f *L0Fetcher) doGet(ctx context.Context, targetURL, etag, lastMod string, headers map[string]string) (*http.Response, error) {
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
	return f.client.Do(req)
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
		return res, fmt.Errorf("L0 feed HTTP %d", resp.StatusCode)
	}
	body, err := readBodyMaybeGzip(resp, feedURL, 8*1024*1024)
	if err != nil {
		return res, err
	}
	parsed, err := f.parser.Parse(bytes.NewReader(body))
	if err != nil {
		return res, fmt.Errorf("parse native feed: %w", err)
	}
	baseURL, _ := url.Parse(feedURL)
	res.Title = strings.TrimSpace(parsed.Title)
	res.Description = strings.TrimSpace(parsed.Description)
	res.SiteURL = strings.TrimSpace(parsed.Link)
	if res.SiteURL != "" && baseURL != nil {
		res.SiteURL = resolveURL(baseURL, res.SiteURL)
	}

	items := make([]db.Item, 0, len(parsed.Items))
	for _, gi := range parsed.Items {
		pub := time.Now().UTC()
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
		encURL, encType := "", ""
		if len(gi.Enclosures) > 0 {
			encURL = gi.Enclosures[0].URL
			encType = gi.Enclosures[0].Type
		}
		itemLink := strings.TrimSpace(gi.Link)
		if itemLink != "" && baseURL != nil {
			itemLink = resolveURL(baseURL, itemLink)
		}
		contentHTML := gi.Content
		if contentHTML == "" {
			contentHTML = gi.Description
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
		return res, fmt.Errorf("L0 sitemap HTTP %d", resp.StatusCode)
	}
	body, err := readBodyMaybeGzip(resp, sitemapURL, 8*1024*1024)
	if err != nil {
		return res, err
	}

	// If it's a sitemap index, follow the most recent/news child sitemap once.
	if bytes.Contains(body, []byte("<sitemapindex")) {
		var idx xmlSitemapIndex
		if err := xml.Unmarshal(body, &idx); err == nil && len(idx.Sitemaps) > 0 {
			chosen := idx.Sitemaps[0].Loc
			for _, sm := range idx.Sitemaps {
				low := strings.ToLower(sm.Loc)
				if strings.Contains(low, "news") || strings.Contains(low, "post") || strings.Contains(low, "article") {
					chosen = sm.Loc
					break
				}
			}
			if chosen != "" && chosen != sitemapURL {
				return f.FetchSitemap(ctx, chosen, "", "", headers, maxItems)
			}
		}
	}

	var us xmlURLSet
	if err := xml.Unmarshal(body, &us); err != nil {
		return res, fmt.Errorf("parse sitemap xml: %w", err)
	}
	if len(us.URLs) == 0 {
		return res, fmt.Errorf("sitemap contains no url entries")
	}

	items := make([]db.Item, 0, min(len(us.URLs), maxItems))
	for _, entry := range us.URLs {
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
			pub = time.Now().UTC()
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
	if u, err := url.Parse(sitemapURL); err == nil {
		res.SiteURL = u.Scheme + "://" + u.Host
		res.Title = u.Host + " (Sitemap)"
	}
	res.Items = items
	return res, nil
}

// ProbeWebsite inspects HTML <link rel="alternate"> tags, robots.txt News Sitemaps,
// and well-known feed paths (/feed, /rss.xml, /atom.xml) if none were linked.
func (f *L0Fetcher) ProbeWebsite(ctx context.Context, targetURL string) (*L0ProbeResult, error) {
	out := &L0ProbeResult{}
	baseURL, err := url.Parse(targetURL)
	if err != nil {
		return out, err
	}

	// 1. Check target page for native feed content or <link rel="alternate"> tags.
	resp, err := f.doGet(ctx, targetURL, "", "", nil)
	if err == nil {
		defer resp.Body.Close()
		ct := strings.ToLower(resp.Header.Get("Content-Type"))
		body, _ := readBodyMaybeGzip(resp, targetURL, 2*1024*1024)
		head := bytes.TrimSpace(body[:min(len(body), 512)])

		if strings.Contains(ct, "rss") || strings.Contains(ct, "atom") || strings.Contains(ct, "feed+json") ||
			bytes.Contains(head, []byte("<rss")) || bytes.Contains(head, []byte("<feed")) {
			out.NativeFeeds = append(out.NativeFeeds, targetURL)
			return out, nil
		}
		if bytes.Contains(head, []byte("<urlset")) || bytes.Contains(head, []byte("<sitemapindex")) {
			out.Sitemaps = append(out.Sitemaps, targetURL)
			return out, nil
		}

		doc, err := goquery.NewDocumentFromReader(bytes.NewReader(body))
		if err == nil {
			out.Title = strings.TrimSpace(doc.Find("title").First().Text())
			if desc, ok := doc.Find(`meta[name="description"]`).Attr("content"); ok {
				out.Description = strings.TrimSpace(desc)
			}
			seen := map[string]bool{}
			doc.Find(`link[rel~="alternate"]`).Each(func(_ int, sel *goquery.Selection) {
				t := strings.ToLower(sel.AttrOr("type", ""))
				href := strings.TrimSpace(sel.AttrOr("href", ""))
				if href == "" {
					return
				}
				if strings.Contains(t, "rss") || strings.Contains(t, "atom") || strings.Contains(t, "feed+json") {
					if abs := resolveURL(baseURL, href); abs != "" && !seen[abs] {
						seen[abs] = true
						out.NativeFeeds = append(out.NativeFeeds, abs)
					}
				}
			})
		}
	}

	// 2. Check robots.txt for News Sitemap / Sitemap entries.
	robotsURL := fmt.Sprintf("%s://%s/robots.txt", baseURL.Scheme, baseURL.Host)
	rResp, err := f.doGet(ctx, robotsURL, "", "", nil)
	if err == nil {
		defer rResp.Body.Close()
		if rResp.StatusCode == http.StatusOK {
			raw, _ := io.ReadAll(io.LimitReader(rResp.Body, 256*1024))
			seenSM := map[string]bool{}
			for _, line := range strings.Split(string(raw), "\n") {
				trimmed := strings.TrimSpace(line)
				if len(trimmed) > 8 && strings.EqualFold(trimmed[:8], "sitemap:") {
					sm := strings.TrimSpace(trimmed[8:])
					if sm != "" && !seenSM[sm] {
						seenSM[sm] = true
						out.Sitemaps = append(out.Sitemaps, sm)
					}
				}
			}
		}
	}

	// 3. If no native feed was advertised via <link>, probe common blog/portal feed paths quickly.
	if len(out.NativeFeeds) == 0 && (baseURL.Path == "" || baseURL.Path == "/") {
		for _, suffix := range []string{"/feed", "/rss.xml", "/atom.xml", "/index.xml"} {
			cand := fmt.Sprintf("%s://%s%s", baseURL.Scheme, baseURL.Host, suffix)
			pCtx, cancel := context.WithTimeout(ctx, 4*time.Second)
			pResp, err := f.doGet(pCtx, cand, "", "", nil)
			cancel()
			if err != nil {
				continue
			}
			ct := strings.ToLower(pResp.Header.Get("Content-Type"))
			buf, _ := io.ReadAll(io.LimitReader(pResp.Body, 1024))
			_ = pResp.Body.Close()
			if pResp.StatusCode == http.StatusOK && (strings.Contains(ct, "xml") || strings.Contains(ct, "rss") || strings.Contains(ct, "atom") || bytes.Contains(buf, []byte("<rss")) || bytes.Contains(buf, []byte("<feed"))) {
				out.NativeFeeds = append(out.NativeFeeds, cand)
				break
			}
		}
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

func stripHTMLQuick(s string) string {
	if s == "" {
		return ""
	}
	doc, err := goquery.NewDocumentFromReader(strings.NewReader(s))
	if err != nil {
		return s
	}
	return strings.TrimSpace(strings.Join(strings.Fields(doc.Text()), " "))
}
