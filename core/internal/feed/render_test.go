package feed

import (
	"strings"
	"testing"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/media"
)

func TestRenderFeedsAutoStripPlaceholderAndKnownBadImages(t *testing.T) {
	vault := crypto.NewVault("feed-render-secret")
	proxy := media.NewProxy(vault, "https://rss.example.com", t.TempDir(), 8)
	proxy.MarkBad("https://cdn.broken.example/404-cover.jpg", "http_4xx", time.Hour)

	now := time.Now().UTC()
	items := []db.Item{
		{
			GUID:         "g1",
			CanonicalURL: "https://sspai.com/post/1",
			Title:        "派早报：测试条目 1",
			ImageURL:     "https://cdn-static.sspai.com/ui/img-placeholder.png",
			ContentHTML:  `<p><img src="https://cdn-static.sspai.com/ui/img-placeholder.png" alt="stub"/></p>`,
			PublishedAt:  now,
		},
		{
			GUID:         "g2",
			CanonicalURL: "https://news.example.com/2",
			Title:        "Broken Cover Article",
			ImageURL:     "https://cdn.broken.example/404-cover.jpg",
			ContentHTML:  `<p><img src="https://cdn.broken.example/404-cover.jpg"/></p><p>Clean body text</p>`,
			PublishedAt:  now.Add(-time.Minute),
		},
		{
			GUID:         "g3",
			CanonicalURL: "https://news.example.com/3",
			Title:        "Valid Cover Article",
			ImageURL:     "https://cdn.ok.example/photo.webp",
			ContentHTML:  `<p><img src="https://cdn.ok.example/photo.webp"/></p><p>With photo</p>`,
			PublishedAt:  now.Add(-2 * time.Minute),
		},
	}

	meta := Meta{
		Title:      "#派早报 - 少数派",
		SiteURL:    "https://sspai.com",
		FeedURL:    "https://rss.example.com/feeds/sspai.xml",
		ProxyMedia: true,
	}

	rssBytes, err := RenderRSS2(meta, items, proxy)
	if err != nil {
		t.Fatalf("RenderRSS2: %v", err)
	}
	rss := string(rssBytes)
	if strings.Contains(rss, "img-placeholder.png") {
		t.Fatalf("placeholder image leaked into RSS 2.0:\n%s", rss)
	}
	if strings.Contains(rss, "404-cover.jpg") {
		t.Fatalf("known-bad broken image leaked into RSS 2.0:\n%s", rss)
	}
	if strings.Count(rss, "<enclosure ") != 1 {
		t.Fatalf("expected exactly 1 <enclosure> (only for the valid cover), got:\n%s", rss)
	}
	if !strings.Contains(rss, `type="image/webp"`) {
		t.Fatalf("expected inferred MIME image/webp for valid cover enclosure:\n%s", rss)
	}
	if !strings.Contains(rss, "Clean body text") {
		t.Fatalf("expected article prose preserved after stripping broken <img>:\n%s", rss)
	}

	jfBytes, err := RenderJSONFeed(meta, items, proxy)
	if err != nil {
		t.Fatalf("RenderJSONFeed: %v", err)
	}
	jf := string(jfBytes)
	if strings.Contains(jf, "img-placeholder.png") || strings.Contains(jf, "404-cover.jpg") {
		t.Fatalf("bad images leaked into JSON Feed:\n%s", jf)
	}
}
