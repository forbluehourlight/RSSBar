package media

import (
	"bytes"
	"context"
	"image"
	"image/color"
	"image/png"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
)

func makeTestPNG(w, h int, colorful bool, transparent bool) []byte {
	img := image.NewNRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			if transparent {
				img.SetNRGBA(x, y, color.NRGBA{R: 0, G: 0, B: 0, A: 0})
			} else if colorful {
				img.SetNRGBA(x, y, color.NRGBA{
					R: uint8((x * 7) % 256),
					G: uint8((y * 9) % 256),
					B: uint8(((x + y) * 5) % 256),
					A: 255,
				})
			} else {
				// Subtle solid gray skeleton placeholder (mimics sspai img-placeholder.png)
				v := uint8(194 + (x+y)%4)
				img.SetNRGBA(x, y, color.NRGBA{R: v, G: v, B: v, A: 255})
			}
		}
	}
	var buf bytes.Buffer
	_ = png.Encode(&buf, img)
	return buf.Bytes()
}

func TestMediaProxySSRFAndXSSProtection(t *testing.T) {
	vault := crypto.NewVault("media-test-secret")

	validPNG := makeTestPNG(48, 48, true, false)

	// Mock upstream serving safe PNG, dangerous HTML, and SVG
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/ok.png":
			w.Header().Set("Content-Type", "image/png")
			_, _ = w.Write(validPNG)
		case "/evil.html":
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			_, _ = w.Write([]byte("<script>alert(1)</script>"))
		case "/icon.svg":
			w.Header().Set("Content-Type", "image/svg+xml")
			_, _ = w.Write([]byte("<svg><script>alert(1)</script></svg>"))
		}
	}))
	defer upstream.Close()

	// 1. Default strict mode MUST block loopback SSRF (127.0.0.1)
	strictProxy := NewProxy(vault, "http://rssbar.local", t.TempDir(), 8)
	signedLoopback := strictProxy.BuildProxyURL(upstream.URL+"/ok.png", "")
	rrSSRF := httptest.NewRecorder()
	strictProxy.ServeHTTP(rrSSRF, httptest.NewRequest(http.MethodGet, strings.TrimPrefix(signedLoopback, "http://rssbar.local"), nil))
	if rrSSRF.Code != http.StatusForbidden {
		t.Fatalf("expected 403 SSRF block on loopback upstream, got %d (%s)", rrSSRF.Code, rrSSRF.Body.String())
	}

	// 2. With loopback allowed (local test), verify HTML XSS rejection, SVG sandboxing, and cache HIT
	testProxy := NewProxy(vault, "http://rssbar.local", t.TempDir(), 8)
	testProxy.SetAllowPrivateNet(true)

	// Reject text/html
	signedHTML := testProxy.BuildProxyURL(upstream.URL+"/evil.html", "")
	rrHTML := httptest.NewRecorder()
	testProxy.ServeHTTP(rrHTML, httptest.NewRequest(http.MethodGet, strings.TrimPrefix(signedHTML, "http://rssbar.local"), nil))
	if rrHTML.Code != http.StatusUnsupportedMediaType {
		t.Fatalf("expected 415 for text/html upstream, got %d", rrHTML.Code)
	}

	// Sandbox SVG with attachment + CSP
	signedSVG := testProxy.BuildProxyURL(upstream.URL+"/icon.svg", "")
	rrSVG := httptest.NewRecorder()
	testProxy.ServeHTTP(rrSVG, httptest.NewRequest(http.MethodGet, strings.TrimPrefix(signedSVG, "http://rssbar.local"), nil))
	if rrSVG.Code != http.StatusOK {
		t.Fatalf("expected 200 for svg, got %d", rrSVG.Code)
	}
	if !strings.Contains(rrSVG.Header().Get("Content-Security-Policy"), "sandbox") {
		t.Fatalf("missing sandbox CSP on SVG")
	}
	if rrSVG.Header().Get("Content-Disposition") != "attachment" {
		t.Fatalf("expected attachment disposition on SVG")
	}

	// Safe PNG MISS -> HIT
	signedPNG := testProxy.BuildProxyURL(upstream.URL+"/ok.png", "")
	rr1 := httptest.NewRecorder()
	testProxy.ServeHTTP(rr1, httptest.NewRequest(http.MethodGet, strings.TrimPrefix(signedPNG, "http://rssbar.local"), nil))
	if rr1.Code != http.StatusOK || rr1.Header().Get("X-RSSBar-Cache") != "MISS" || rr1.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatalf("unexpected first PNG response: code=%d headers=%v", rr1.Code, rr1.Header())
	}
	rr2 := httptest.NewRecorder()
	testProxy.ServeHTTP(rr2, httptest.NewRequest(http.MethodGet, strings.TrimPrefix(signedPNG, "http://rssbar.local"), nil))
	if rr2.Code != http.StatusOK || rr2.Header().Get("X-RSSBar-Cache") != "HIT" {
		t.Fatalf("expected second PNG response cache HIT, got code=%d cache=%q", rr2.Code, rr2.Header().Get("X-RSSBar-Cache"))
	}
}

func TestSmartSocialCDNAntiHotlinkReferers(t *testing.T) {
	cases := map[string]string{
		"mmbiz.qpic.cn":            "https://mp.weixin.qq.com/",
		"sns-webpic-qc.xhscdn.com": "https://www.xiaohongshu.com/",
		"picx.zhimg.com":           "https://www.zhihu.com/",
		"pbs.twimg.com":            "https://x.com/",
		"cdn4.telesco.pe":          "https://t.me/",
		"cdn1.cdn-telegram.org":    "https://t.me/",
		"wx1.sinaimg.cn":           "https://weibo.com/",
		"cdnfile.sspai.com":        "https://sspai.com/",
	}
	for host, want := range cases {
		if got := resolveSmartReferer(host, "https://fallback.example/"); got != want {
			t.Errorf("resolveSmartReferer(%q) = %q, want %q", host, got, want)
		}
	}
}

func TestSmartImageValidationAutoSkipsBlankBrokenAndDuplicateImages(t *testing.T) {
	// 1. Static placeholder URL matcher (precision & zero false positives)
	placeholders := []string{
		"https://cdn-static.sspai.com/ui/img-placeholder.png",
		"https://example.com/assets/blank.gif",
		"https://example.com/static/loading.gif",
		"https://example.com/img/grey.png",
		"https://example.com/static/default-cover.jpg",
		"data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
		"",
	}
	for _, u := range placeholders {
		if !IsPlaceholderImageURL(u) {
			t.Errorf("expected IsPlaceholderImageURL(%q) = true", u)
		}
	}
	realURLs := []string{
		"https://cdn.example.com/uploads/2026/gray-macbook-pro-review.jpg",
		"https://cdnfile.sspai.com/2026/12/14/article-banner.png",
		"https://pbs.twimg.com/media/abc123.jpg",
	}
	for _, u := range realURLs {
		if IsPlaceholderImageURL(u) {
			t.Errorf("expected IsPlaceholderImageURL(%q) = false (must not false-positive on real editorial photo)", u)
		}
	}

	// 2. Live HTTP probe & item cleaning against real PNG, solid-gray placeholder, transparent PNG, 1x1 pixel, 404, HTML error
	realPNG := makeTestPNG(64, 64, true, false)
	blankGrayPNG := makeTestPNG(100, 100, false, false)
	transparentPNG := makeTestPNG(64, 64, false, true)
	tinyPixelPNG := makeTestPNG(1, 1, true, false)

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/real-1.png", "/real-2.png", "/real-3.png", "/dup-stub.png":
			w.Header().Set("Content-Type", "image/png")
			_, _ = w.Write(realPNG)
		case "/opaque-blank-gray.png":
			w.Header().Set("Content-Type", "image/png")
			_, _ = w.Write(blankGrayPNG)
		case "/opaque-transparent.png":
			w.Header().Set("Content-Type", "image/png")
			_, _ = w.Write(transparentPNG)
		case "/tracker-1x1.png":
			w.Header().Set("Content-Type", "image/png")
			_, _ = w.Write(tinyPixelPNG)
		case "/html-error.jpg":
			w.Header().Set("Content-Type", "text/html")
			_, _ = w.Write([]byte("<html>403 hotlink denied</html>"))
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()

	vault := crypto.NewVault("img-validate-secret")
	p := NewProxy(vault, "http://rssbar.local", t.TempDir(), 8)
	p.SetAllowPrivateNet(true)

	ctx := context.Background()
	items := []db.Item{
		{
			Title:        "Valid Photo",
			CanonicalURL: srv.URL + "/a1",
			ImageURL:     srv.URL + "/real-1.png",
			ContentHTML:  `<p><img src="` + srv.URL + `/real-1.png" alt="ok"/></p><p>Article body</p>`,
		},
		{
			Title:        "Opaque Solid Gray Blank Placeholder",
			CanonicalURL: srv.URL + "/a2",
			ImageURL:     srv.URL + "/opaque-blank-gray.png",
			ContentHTML:  `<p><img src="` + srv.URL + `/opaque-blank-gray.png"/></p><p>Only text should remain</p>`,
		},
		{
			Title:        "Transparent Stub",
			CanonicalURL: srv.URL + "/a3",
			ImageURL:     srv.URL + "/opaque-transparent.png",
			ContentHTML:  `<figure><img src="` + srv.URL + `/opaque-transparent.png"/></figure>`,
		},
		{
			Title:        "404 Broken & 1x1 Pixel & HTML Error",
			CanonicalURL: srv.URL + "/a4",
			ImageURL:     srv.URL + "/missing-404.jpg",
			ContentHTML:  `<p><img src="` + srv.URL + `/missing-404.jpg"/></p><p><img src="` + srv.URL + `/tracker-1x1.png"/></p><p><img src="` + srv.URL + `/html-error.jpg"/></p><p>Clean prose</p>`,
		},
	}

	cleaned, removed := p.CleanItemsImages(ctx, items, true)
	if removed == 0 {
		t.Fatalf("expected bad images to be removed")
	}
	if cleaned[0].ImageURL != srv.URL+"/real-1.png" || !strings.Contains(cleaned[0].ContentHTML, "/real-1.png") {
		t.Fatalf("valid photo should be preserved, got img=%q html=%q", cleaned[0].ImageURL, cleaned[0].ContentHTML)
	}
	if cleaned[1].ImageURL != "" || strings.Contains(cleaned[1].ContentHTML, "<img") || !strings.Contains(cleaned[1].ContentHTML, "Only text should remain") {
		t.Fatalf("solid gray placeholder should be stripped cleanly, got img=%q html=%q", cleaned[1].ImageURL, cleaned[1].ContentHTML)
	}
	if cleaned[2].ImageURL != "" || cleaned[2].ContentHTML != "" {
		t.Fatalf("transparent placeholder & empty <figure> should be completely stripped, got img=%q html=%q", cleaned[2].ImageURL, cleaned[2].ContentHTML)
	}
	if cleaned[3].ImageURL != "" || strings.Contains(cleaned[3].ContentHTML, "<img") || strings.TrimSpace(cleaned[3].ContentHTML) != "<p>Clean prose</p>" {
		t.Fatalf("404/1x1/html-error images and empty <p> wrappers should be stripped, got img=%q html=%q", cleaned[3].ImageURL, cleaned[3].ContentHTML)
	}
	if !p.IsKnownBad(srv.URL + "/missing-404.jpg") {
		t.Fatalf("expected 404 image to be cached as known-bad for zero-network render pruning")
	}

	// 3. Batch-duplicate cover stub detection (3+ items repeating the same URL -> stripped automatically!)
	dupBatch := []db.Item{
		{Title: "D1", ImageURL: srv.URL + "/dup-stub.png", ContentHTML: `<p><img src="` + srv.URL + `/dup-stub.png"/></p>`},
		{Title: "D2", ImageURL: srv.URL + "/dup-stub.png", ContentHTML: `<p><img src="` + srv.URL + `/dup-stub.png"/></p>`},
		{Title: "D3", ImageURL: srv.URL + "/dup-stub.png", ContentHTML: `<p><img src="` + srv.URL + `/dup-stub.png"/></p>`},
	}
	cleanedDup := CleanItemsImagesStatic(dupBatch, p)
	for i, it := range cleanedDup {
		if it.ImageURL != "" || it.ContentHTML != "" {
			t.Fatalf("batch-duplicate stub item %d should have empty image/html, got img=%q html=%q", i, it.ImageURL, it.ContentHTML)
		}
	}
}
