package ingest

import (
	"bytes"
	"compress/gzip"
	"context"
	"encoding/base64"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"net/smtp"
	"strings"
	"testing"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"golang.org/x/text/encoding/simplifiedchinese"
)

func TestL0NativeFeedAndConditional304(t *testing.T) {
	const etag = `"v1-rss-etag"`
	rssXML := `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>Demo Tech News</title>
  <link>https://demo.example.com</link>
  <description>Latest AI News</description>
  <item>
    <title>Next-Gen RSS Engine Released</title>
    <link>https://demo.example.com/posts/1?utm_source=rss</link>
    <guid>post-1</guid>
    <pubDate>Thu, 10 Dec 2026 07:00:00 +0000</pubDate>
    <description>Fast, low-memory, self-healing RSS core.</description>
  </item>
</channel></rss>`

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("If-None-Match") == etag {
			w.WriteHeader(http.StatusNotModified)
			return
		}
		w.Header().Set("ETag", etag)
		w.Header().Set("Content-Type", "application/rss+xml")
		_, _ = w.Write([]byte(rssXML))
	}))
	defer ts.Close()

	l0 := NewL0Fetcher()
	// Default L0Fetcher must block loopback SSRF!
	if _, ssrfErr := l0.FetchNativeFeed(context.Background(), ts.URL, "", "", nil); ssrfErr == nil {
		t.Fatalf("expected default L0Fetcher to block loopback SSRF %s", ts.URL)
	}
	l0.SetAllowPrivateNet(true)
	res, err := l0.FetchNativeFeed(context.Background(), ts.URL, "", "", nil)
	if err != nil {
		t.Fatalf("FetchNativeFeed failed: %v", err)
	}
	if res.NotModified || len(res.Items) != 1 || res.Items[0].Title != "Next-Gen RSS Engine Released" {
		t.Fatalf("unexpected L0 native feed result: %+v", res)
	}
	if res.ETag != etag {
		t.Fatalf("expected etag %s, got %s", etag, res.ETag)
	}

	// Conditional 304 check
	res2, err := l0.FetchNativeFeed(context.Background(), ts.URL, etag, "", nil)
	if err != nil {
		t.Fatalf("second FetchNativeFeed failed: %v", err)
	}
	if !res2.NotModified {
		t.Fatalf("expected 304 NotModified on conditional ETag fetch")
	}
}

func TestL0NewsSitemapAndWebsiteProbe(t *testing.T) {
	var baseURL string
	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html")
		_, _ = fmt.Fprintf(w, `<html><head><title>Global Daily</title><link rel="alternate" type="application/rss+xml" href="/feed.xml" /></head><body>Hello</body></html>`)
	})
	mux.HandleFunc("/robots.txt", func(w http.ResponseWriter, r *http.Request) {
		_, _ = fmt.Fprintf(w, "User-agent: *\nSitemap: %s/news-sitemap.xml\n", baseURL)
	})
	mux.HandleFunc("/news-sitemap.xml", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/xml")
		_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
  <url>
    <loc>https://global.example.com/ai-breakthrough</loc>
    <news:news>
      <news:publication_date>2026-12-10T06:30:00Z</news:publication_date>
      <news:title>Major AI Systems Breakthrough</news:title>
      <news:keywords>AI, Systems</news:keywords>
    </news:news>
  </url>
  <url>
    <loc>https://global.example.com/energy-grid-2026</loc>
    <lastmod>2026-12-10T05:00:00Z</lastmod>
  </url>
</urlset>`))
	})

	ts := httptest.NewServer(mux)
	defer ts.Close()
	baseURL = ts.URL

	l0 := NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	probe, err := l0.ProbeWebsite(context.Background(), baseURL)
	if err != nil {
		t.Fatalf("ProbeWebsite failed: %v", err)
	}
	if len(probe.NativeFeeds) != 1 || !strings.HasSuffix(probe.NativeFeeds[0], "/feed.xml") {
		t.Fatalf("expected discovered native feed, got %+v", probe.NativeFeeds)
	}
	if len(probe.Sitemaps) != 1 || !strings.HasSuffix(probe.Sitemaps[0], "/news-sitemap.xml") {
		t.Fatalf("expected discovered news sitemap, got %+v", probe.Sitemaps)
	}

	smRes, err := l0.FetchSitemap(context.Background(), baseURL+"/news-sitemap.xml", "", "", nil, 10)
	if err != nil {
		t.Fatalf("FetchSitemap failed: %v", err)
	}
	if len(smRes.Items) != 2 {
		t.Fatalf("expected 2 sitemap items, got %d", len(smRes.Items))
	}
	if smRes.Items[0].Title != "Major AI Systems Breakthrough" {
		t.Fatalf("unexpected news sitemap title: %q", smRes.Items[0].Title)
	}
	if smRes.Items[1].Title != "energy grid 2026" {
		t.Fatalf("expected humanized slug title, got %q", smRes.Items[1].Title)
	}
}

func TestNewsletterSMTPInboundEndToEnd(t *testing.T) {
	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("open sqlite memory: %v", err)
	}
	defer store.Close()

	inbound := "sub-demo@in.rss.test"
	src := &db.Source{
		Name:           "Stratechery Daily",
		Type:           db.SourceTypeNewsletter,
		Enabled:        true,
		InboundAddress: inbound,
	}
	if err := store.CreateSource(context.Background(), src, "newsletter"); err != nil {
		t.Fatalf("create newsletter source: %v", err)
	}

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen tcp: %v", err)
	}
	ns := NewNewsletterServer(store, ln.Addr().String(), "in.rss.test")
	go func() {
		_ = ns.server.Serve(ln)
	}()
	defer ns.Close()

	time.Sleep(50 * time.Millisecond)

	rawEmail := strings.Join([]string{
		"From: Ben Thompson <ben@stratechery.com>",
		"To: " + inbound,
		"Subject: =?UTF-8?B?5q+P5pel56eR5oqA566A5oql?=", // "每日科技简报"
		"Message-ID: <issue-42@stratechery.com>",
		"MIME-Version: 1.0",
		"Content-Type: multipart/alternative; boundary=BOUND42",
		"",
		"--BOUND42",
		"Content-Type: text/plain; charset=UTF-8",
		"",
		"Plain text summary of today's newsletter.",
		"--BOUND42",
		"Content-Type: text/html; charset=UTF-8",
		"",
		"<h1>Daily Briefing</h1><p>Full HTML newsletter body.</p>",
		"--BOUND42--",
	}, "\r\n")

	if err := smtp.SendMail(ln.Addr().String(), nil, "ben@stratechery.com", []string{inbound}, []byte(rawEmail)); err != nil {
		t.Fatalf("smtp.SendMail failed: %v", err)
	}

	items, err := store.ListItemsBySource(context.Background(), src.ID, 10)
	if err != nil {
		t.Fatalf("list items: %v", err)
	}
	if len(items) != 1 {
		t.Fatalf("expected 1 ingested newsletter item, got %d", len(items))
	}
	if items[0].Title != "每日科技简报" {
		t.Fatalf("expected decoded UTF-8 subject '每日科技简报', got %q", items[0].Title)
	}
	if !strings.Contains(items[0].ContentHTML, "Full HTML newsletter body") {
		t.Fatalf("unexpected HTML content: %q", items[0].ContentHTML)
	}

	// Test Chinese GBK newsletter subject + body decoding!
	gbkEnc := simplifiedchinese.GBK.NewEncoder()
	gbkSubj, _ := gbkEnc.Bytes([]byte("财经晨报：人工智能新突破"))
	gbkBody, _ := gbkEnc.Bytes([]byte("<p>这是 GBK 编码的中文新闻简报正文。</p>"))
	gbkEmail := strings.Join([]string{
		"From: editor@finance.cn",
		"To: <" + inbound + ">",
		"Subject: =?GBK?B?" + base64.StdEncoding.EncodeToString(gbkSubj) + "?=",
		"Message-ID: <gbk-issue-99@finance.cn>",
		"MIME-Version: 1.0",
		"Content-Type: text/html; charset=GBK",
		"Content-Transfer-Encoding: base64",
		"",
		base64.StdEncoding.EncodeToString(gbkBody),
	}, "\r\n")
	if _, err := ns.IngestRawEmail(context.Background(), "<"+inbound+">", []byte(gbkEmail)); err != nil {
		t.Fatalf("GBK IngestRawEmail failed: %v", err)
	}
	items2, _ := store.ListItemsBySource(context.Background(), src.ID, 10)
	if len(items2) != 2 {
		t.Fatalf("expected 2 items after GBK email, got %d", len(items2))
	}
	foundGBK := false
	for _, it := range items2 {
		if it.Title == "财经晨报：人工智能新突破" && strings.Contains(it.ContentHTML, "GBK 编码的中文新闻简报正文") {
			foundGBK = true
		}
	}
	if !foundGBK {
		t.Fatalf("GBK newsletter was not decoded to UTF-8 cleanly: %+v", items2)
	}
}

func TestL0GzippedNewsSitemap(t *testing.T) {
	xmlData := `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
  <url>
    <loc>https://news.example.com/gzip-story</loc>
    <news:news>
      <news:publication><news:name>Example Global</news:name></news:publication>
      <news:publication_date>2026-12-10T09:00:00Z</news:publication_date>
      <news:title>Gzipped News Sitemap Story</news:title>
    </news:news>
  </url>
</urlset>`
	var gzBuf bytes.Buffer
	gw := gzip.NewWriter(&gzBuf)
	_, _ = gw.Write([]byte(xmlData))
	_ = gw.Close()

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/gzip")
		_, _ = w.Write(gzBuf.Bytes())
	}))
	defer ts.Close()

	l0 := NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	res, err := l0.FetchSitemap(context.Background(), ts.URL+"/news.xml.gz", "", "", nil, 10)
	if err != nil {
		t.Fatalf("FetchSitemap gzip failed: %v", err)
	}
	if len(res.Items) != 1 || res.Items[0].Title != "Gzipped News Sitemap Story" || res.Items[0].Author != "Example Global" {
		t.Fatalf("unexpected gzip sitemap result: %+v", res.Items)
	}
}

func TestL0Transient503RetryAndMediaAbsolutization(t *testing.T) {
	hits := 0
	var base string
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits++
		if hits == 1 {
			w.Header().Set("Retry-After", "1")
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", "application/rss+xml")
		_, _ = fmt.Fprintf(w, "\xef\xbb\xbf<?xml version=\"1.0\"?>"+
			`<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>Retry Feed</title><link>%s</link>`+
			`<item><title>Recovered Item</title><link>/p/1</link><media:thumbnail url="/thumb.jpg"/>`+
			`<description><![CDATA[<p>Body <img src="/pic.png"/></p>]]></description></item></channel></rss>`, base)
	}))
	defer ts.Close()
	base = ts.URL

	l0 := NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	res, err := l0.FetchNativeFeed(context.Background(), base+"/feed.xml", "", "", nil)
	if err != nil {
		t.Fatalf("expected automatic retry recovery from transient 503, got error: %v", err)
	}
	if hits != 2 || len(res.Items) != 1 {
		t.Fatalf("expected 2 hits and 1 item, got hits=%d items=%d", hits, len(res.Items))
	}
	if res.Items[0].ImageURL != base+"/thumb.jpg" {
		t.Fatalf("expected resolved media:thumbnail %s/thumb.jpg, got %q", base, res.Items[0].ImageURL)
	}
	if !strings.Contains(res.Items[0].ContentHTML, `src="`+base+`/pic.png"`) {
		t.Fatalf("expected absolutized img src in ContentHTML, got %q", res.Items[0].ContentHTML)
	}
}

func TestL0GBKAndDirtyAmpersandFeedAndOPMLParser(t *testing.T) {
	// 1. GBK-encoded RSS with bare unescaped '&' in title + icon
	rawUTF8 := `<?xml version="1.0" encoding="GBK"?>
<rss version="2.0"><channel>
  <title>科技 & 开源快讯</title>
  <link>https://cn.example.com</link>
  <image><url>https://cn.example.com/icon.png</url></image>
  <item>
    <title>深度解析：A & B 架构升级</title>
    <link>https://cn.example.com/post/1</link>
    <description>正文包含 R&D 关键进展</description>
  </item>
</channel></rss>`
	gbkBytes, err := simplifiedchinese.GB18030.NewEncoder().Bytes([]byte(rawUTF8))
	if err != nil {
		t.Fatalf("encode GBK test XML: %v", err)
	}

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/rss+xml; charset=gbk")
		_, _ = w.Write(gbkBytes)
	}))
	defer ts.Close()

	l0 := NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	res, err := l0.FetchNativeFeed(context.Background(), ts.URL+"/gbk.xml", "", "", nil)
	if err != nil {
		t.Fatalf("FetchNativeFeed GBK + bare & failed: %v", err)
	}
	if res.FeedType != "rss" || res.IconURL != "https://cn.example.com/icon.png" {
		t.Fatalf("unexpected metadata: type=%q icon=%q", res.FeedType, res.IconURL)
	}
	if len(res.Items) != 1 || !strings.Contains(res.Items[0].Title, "A & B") {
		t.Fatalf("expected decoded GBK Chinese title with &, got %+v", res.Items)
	}

	// 2. OPML 2.0 nested folder parsing & deduplication
	opml := `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head><title>My Feeds</title></head>
  <body>
    <outline text="Tech & AI">
      <outline text="Cloudflare Blog" type="rss" xmlUrl="https://blog.cloudflare.com/rss/" htmlUrl="https://blog.cloudflare.com/" />
      <outline text="Duplicate CF" type="rss" xmlUrl="https://blog.cloudflare.com/rss" />
    </outline>
    <outline title="Direct Atom" xmlUrl="https://example.org/atom.xml" />
  </body>
</opml>`
	feeds, format, err := ParseFeedImportText(opml)
	if err != nil || format != "opml" {
		t.Fatalf("ParseFeedImportText OPML failed: format=%q err=%v", format, err)
	}
	if len(feeds) != 2 || feeds[0].Category != "Tech & AI" || feeds[0].Name != "Cloudflare Blog" || feeds[1].Name != "Direct Atom" {
		t.Fatalf("unexpected parsed OPML feeds: %+v", feeds)
	}

	// 3. Plain-text multi-URL list (bare URL + "Title | URL" + comments)
	urlList := "# My custom feeds\nCloudflare | https://blog.cloudflare.com/rss/\nhttps://hnrss.org/frontpage\nhttps://hnrss.org/frontpage/\n"
	urlFeeds, uFmt, err := ParseFeedImportText(urlList)
	if err != nil || uFmt != "urls" || len(urlFeeds) != 2 || urlFeeds[0].Name != "Cloudflare" {
		t.Fatalf("ParseFeedImportText URL list failed: fmt=%q err=%v feeds=%+v", uFmt, err, urlFeeds)
	}
}

func TestL0CrossOriginRedirectStripsCookieAndSitemapDepthCap(t *testing.T) {
	var seenCookieOnTarget string
	targetSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seenCookieOnTarget = r.Header.Get("Cookie")
		w.Header().Set("Content-Type", "application/rss+xml")
		_, _ = w.Write([]byte(`<?xml version="1.0"?><rss version="2.0"><channel><title>Target</title><item><title>OK</title><link>https://example.org/1</link></item></channel></rss>`))
	}))
	defer targetSrv.Close()

	// Redirector on a different local port (different origin)
	redirSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, targetSrv.URL+"/feed.xml", http.StatusFound)
	}))
	defer redirSrv.Close()

	l0 := NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	_, err := l0.FetchNativeFeed(context.Background(), redirSrv.URL+"/start", "", "", map[string]string{
		"Cookie": "session=super-secret-cookie",
	})
	if err != nil {
		t.Fatalf("redirect fetch failed: %v", err)
	}
	if seenCookieOnTarget != "" {
		t.Fatalf("Cookie header leaked across cross-origin redirect: %q", seenCookieOnTarget)
	}

	// Infinite sitemapindex loop must be capped at depth 2 instead of recursing forever
	var smBase string
	smSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		next := "/sm2.xml"
		if r.URL.Path == "/sm2.xml" {
			next = "/sm3.xml"
		} else if r.URL.Path == "/sm3.xml" {
			next = "/sm4.xml"
		}
		_, _ = fmt.Fprintf(w, `<?xml version="1.0"?><sitemapindex><sitemap><loc>%s%s</loc></sitemap></sitemapindex>`, smBase, next)
	}))
	defer smSrv.Close()
	smBase = smSrv.URL

	if _, smErr := l0.FetchSitemap(context.Background(), smBase+"/sm1.xml", "", "", nil, 10); smErr == nil || !strings.Contains(smErr.Error(), "depth exceeded") {
		t.Fatalf("expected sitemapindex recursion depth cap error, got %v", smErr)
	}
}
