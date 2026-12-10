package media

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
)

func TestMediaProxySSRFAndXSSProtection(t *testing.T) {
	vault := crypto.NewVault("media-test-secret")

	// Mock upstream serving safe PNG, dangerous HTML, and SVG
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/ok.png":
			w.Header().Set("Content-Type", "image/png")
			_, _ = w.Write([]byte("PNGDATA"))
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
		"wx1.sinaimg.cn":           "https://weibo.com/",
	}
	for host, want := range cases {
		if got := resolveSmartReferer(host, "https://fallback.example/"); got != want {
			t.Errorf("resolveSmartReferer(%q) = %q, want %q", host, got, want)
		}
	}
}
