package api

import (
	"bytes"
	"context"
	"crypto/tls"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"testing/fstest"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/config"
	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/ingest"
	"github.com/forbluehourlight/RSSBar/core/internal/media"
	"github.com/forbluehourlight/RSSBar/core/internal/plugin"
	"github.com/forbluehourlight/RSSBar/core/internal/scheduler"
	"github.com/forbluehourlight/RSSBar/core/internal/workerclient"
)

func TestFullCoreAPIPipelineFeedsAndAutoHeal(t *testing.T) {
	// 1. Mock upstream image server for Media Proxy verification (real 32x32 colorful PNG)
	pngImg := image.NewNRGBA(image.Rect(0, 0, 32, 32))
	for y := 0; y < 32; y++ {
		for x := 0; x < 32; x++ {
			pngImg.SetNRGBA(x, y, color.NRGBA{R: uint8(x * 8), G: uint8(y * 8), B: 180, A: 255})
		}
	}
	var pngBuf bytes.Buffer
	_ = png.Encode(&pngBuf, pngImg)
	imgSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "image/png")
		_, _ = w.Write(pngBuf.Bytes())
	}))
	defer imgSrv.Close()

	// 2. Mock Python Worker simulating L1 failure -> AI Auto-Heal recovery!
	healCalls := 0
	mockWorker := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/health":
			_, _ = w.Write([]byte(`{"status":"ok","profile":"lite","llm_configured":true,"llm_model":"deepseek-chat","available_levels":["L0","L1"]}`))
		case "/v1/fetch":
			// Simulate site layout break returning 0 items
			_, _ = w.Write([]byte(`{"status":"ok","level_used":"L1","items":[]}`))
		case "/v1/heal":
			healCalls++
			resp := workerclient.HealResponse{
				Healed:        true,
				UsedAI:        true,
				LevelUsed:     "L1",
				NewRecipeYAML: "id: healed-site\nversion: 2\nmatch:\n  url: https://broken.example.com\nfetch:\n  min_level: L1\nextract:\n  strategy: adaptive_dom\n  item_selector: article.v2\nhealth:\n  min_items: 1\n  auto_heal: true\n",
				PreviewItems: []workerclient.WorkerItem{
					{
						Title:        "Healed AI Article About Gemini",
						CanonicalURL: "https://broken.example.com/healed-1",
						Summary:      "Recovered automatically after layout change",
						ContentHTML:  `<p>Recovered!</p><img src="` + imgSrv.URL + `/pic.png" />`,
						ContentText:  "Recovered automatically after layout change",
					},
				},
			}
			_ = json.NewEncoder(w).Encode(resp)
		default:
			http.NotFound(w, r)
		}
	}))
	defer mockWorker.Close()

	// 3. Boot full Go Core stack with in-memory SQLite + temp media cache dir
	tmpDir := t.TempDir()
	cfg := config.Load()
	cfg.AdminToken = "test-admin-secret"
	cfg.SecretKey = "unit-test-vault-secret"
	cfg.PublicURL = "http://rssbar.local"
	cfg.MediaCacheDir = tmpDir
	cfg.SMTPDomain = "in.rssbar.local"
	cfg.SchedulerEnabled = false

	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()

	vault := crypto.NewVault(cfg.SecretKey)
	mp := media.NewProxy(vault, cfg.PublicURL, cfg.MediaCacheDir, 16)
	mp.SetAllowPrivateNet(true) // test uses local httptest.Server
	l0 := ingest.NewL0Fetcher()
	smtpSrv := ingest.NewNewsletterServer(store, ":0", cfg.SMTPDomain)
	wc := workerclient.New(mockWorker.URL, "", 0)
	sched := scheduler.New(cfg, store, vault, l0, wc)
	pm := plugin.NewManager(tmpDir)

	srv := NewServer(cfg, store, vault, mp, l0, smtpSrv, wc, sched, pm, nil)
	handler := srv.Handler()

	doReq := func(method, path string, body any, token string) *httptest.ResponseRecorder {
		var buf bytes.Buffer
		if body != nil {
			_ = json.NewEncoder(&buf).Encode(body)
		}
		req := httptest.NewRequest(method, path, &buf)
		req.Header.Set("Content-Type", "application/json")
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		rr := httptest.NewRecorder()
		handler.ServeHTTP(rr, req)
		return rr
	}

	// Auth enforcement check
	if rr := doReq("GET", "/api/v1/sources", nil, ""); rr.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without admin token, got %d", rr.Code)
	}

	// Health endpoint is public
	if rr := doReq("GET", "/health", nil, ""); rr.Code != http.StatusOK {
		t.Fatalf("expected 200 on /health, got %d", rr.Code)
	}

	// Create a web source with fail_threshold_to_heal: 1 to test automatic AI self-healing!
	brokenRecipe := `id: broken-site
version: 1
match:
  url: https://broken.example.com
fetch:
  min_level: L1
extract:
  strategy: adaptive_dom
  item_selector: article.old-broken
health:
  min_items: 1
  auto_heal: true
  fail_threshold_to_heal: 1
`
	createRR := doReq("POST", "/api/v1/sources", map[string]any{
		"name":        "Broken News Demo",
		"url":         "https://broken.example.com",
		"recipe_yaml": brokenRecipe,
		"proxy_media": true,
	}, cfg.AdminToken)
	if createRR.Code != http.StatusCreated {
		t.Fatalf("create source failed (%d): %s", createRR.Code, createRR.Body.String())
	}
	var created struct {
		Source db.Source `json:"source"`
	}
	_ = json.Unmarshal(createRR.Body.Bytes(), &created)

	// Trigger synchronous fetch -> L1 returns 0 items -> auto-heal fires -> recovers item & bumps recipe to v2!
	fetchRR := doReq("POST", "/api/v1/sources/"+created.Source.ID+"/fetch", nil, cfg.AdminToken)
	if fetchRR.Code != http.StatusOK {
		t.Fatalf("trigger fetch failed (%d): %s", fetchRR.Code, fetchRR.Body.String())
	}
	var outcome scheduler.FetchOutcome
	_ = json.Unmarshal(fetchRR.Body.Bytes(), &outcome)
	if !outcome.Healed || outcome.Status != "healed" || outcome.ItemsNew != 1 {
		t.Fatalf("expected automatic AI self-heal outcome, got %+v", outcome)
	}
	if healCalls != 1 {
		t.Fatalf("expected 1 heal call, got %d", healCalls)
	}

	// Verify Recipe version history has v1 + v2 and rollback works
	versRR := doReq("GET", "/api/v1/sources/"+created.Source.ID+"/recipes", nil, cfg.AdminToken)
	if !strings.Contains(versRR.Body.String(), `"ai_heal"`) {
		t.Fatalf("expected ai_heal in recipe version history: %s", versRR.Body.String())
	}

	// Verify RSS 2.0, ETag 304, Atom 1.0, JSON Feed 1.1, and OPML 2.0 delivery (public, no token required!)
	rssRR := doReq("GET", "/feeds/"+created.Source.Slug+".xml", nil, "")
	if rssRR.Code != http.StatusOK || !strings.Contains(rssRR.Body.String(), "Healed AI Article About Gemini") {
		t.Fatalf("RSS 2.0 render failed (%d): %s", rssRR.Code, rssRR.Body.String())
	}
	feedETag := rssRR.Header().Get("ETag")
	if feedETag == "" {
		t.Fatalf("expected ETag header on outbound RSS feed")
	}
	req304 := httptest.NewRequest(http.MethodGet, "/feeds/"+created.Source.Slug+".xml", nil)
	req304.Header.Set("If-None-Match", feedETag)
	rr304 := httptest.NewRecorder()
	handler.ServeHTTP(rr304, req304)
	if rr304.Code != http.StatusNotModified {
		t.Fatalf("expected 304 Not Modified for matching feed ETag, got %d", rr304.Code)
	}
	// Verify anti-hotlink media proxy URL rewriting inside RSS output
	if !strings.Contains(rssRR.Body.String(), "http://rssbar.local/media/") {
		t.Fatalf("expected rewritten media proxy URL in RSS body: %s", rssRR.Body.String())
	}

	atomRR := doReq("GET", "/feeds/"+created.Source.Slug+".atom", nil, "")
	if atomRR.Code != http.StatusOK || !strings.Contains(atomRR.Body.String(), `<feed xmlns="http://www.w3.org/2005/Atom">`) {
		t.Fatalf("Atom 1.0 render failed (%d)", atomRR.Code)
	}

	jsonRR := doReq("GET", "/feeds/"+created.Source.Slug+".json", nil, "")
	if jsonRR.Code != http.StatusOK || !strings.Contains(jsonRR.Body.String(), `"https://jsonfeed.org/version/1.1"`) {
		t.Fatalf("JSON Feed 1.1 render failed (%d)", jsonRR.Code)
	}

	// Unauthenticated /opml.xml must be rejected (401) to protect private newsletters & BYOC slugs!
	opmlUnauth := doReq("GET", "/opml.xml", nil, "")
	if opmlUnauth.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for unauthenticated /opml.xml, got %d", opmlUnauth.Code)
	}
	opmlRR := doReq("GET", "/opml.xml", nil, cfg.AdminToken)
	if opmlRR.Code != http.StatusOK || !strings.Contains(opmlRR.Body.String(), created.Source.Slug+".xml") {
		t.Fatalf("OPML 2.0 render failed (%d)", opmlRR.Code)
	}
	// Verify Push Ingest rejects non-push web source even with admin token!
	badPushTarget := doReq("POST", "/api/v1/ingest/"+created.Source.ID, map[string]any{
		"items": []map[string]any{{"title": "Injected"}},
	}, cfg.AdminToken)
	if badPushTarget.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when pushing to non-push source, got %d", badPushTarget.Code)
	}
	// Verify Push Ingest returns uniform 401 for bad token on nonexistent ID (no pre-auth enumeration)
	badPushEnum := doReq("POST", "/api/v1/ingest/nonexistent-id", map[string]any{}, "wrong-token")
	if badPushEnum.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for bad push token on nonexistent source, got %d", badPushEnum.Code)
	}

	// Verify HMAC Media Proxy serves upstream image and rejects forged signature
	signedURL := mp.BuildProxyURL(imgSrv.URL+"/pic.png", "https://broken.example.com")
	mediaPath := strings.TrimPrefix(signedURL, cfg.PublicURL)
	mRR := doReq("GET", mediaPath, nil, "")
	if mRR.Code != http.StatusOK || !bytes.Equal(mRR.Body.Bytes(), pngBuf.Bytes()) {
		t.Fatalf("media proxy fetch failed (%d): len=%d", mRR.Code, mRR.Body.Len())
	}
	badMediaRR := doReq("GET", "/media/deadbeef00000000?u=aHR0cHM6Ly9leGFtcGxlLmNvbQ&r=", nil, "")
	if badMediaRR.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for invalid media signature, got %d", badMediaRR.Code)
	}

	// Verify Push Ingest API + Virtual Feed keyword filtering + FTS5 Search
	pushCreate := doReq("POST", "/api/v1/sources/push", map[string]any{"name": "Edge Companion Feed"}, cfg.AdminToken)
	var pushInfo struct {
		Source    db.Source `json:"source"`
		PushToken string    `json:"push_token"`
	}
	_ = json.Unmarshal(pushCreate.Body.Bytes(), &pushInfo)

	pushIngest := doReq("POST", "/api/v1/ingest/"+pushInfo.Source.ID, map[string]any{
		"items": []map[string]any{
			{"title": "DeepSeek R2 Architecture Notes", "canonical_url": "https://x.com/user/status/1", "summary": "AI inference optimization"},
			{"title": "Sponsored Ad Click Here", "canonical_url": "https://x.com/user/status/2", "summary": "Buy now"},
		},
	}, pushInfo.PushToken)
	if pushIngest.Code != http.StatusOK {
		t.Fatalf("push ingest failed (%d): %s", pushIngest.Code, pushIngest.Body.String())
	}

	// Virtual Feed including AI/Gemini/DeepSeek and excluding Sponsored
	vfCreate := doReq("POST", "/api/v1/vfeeds", map[string]any{
		"name":             "AI Curated",
		"include_keywords": []string{"AI", "DeepSeek"},
		"exclude_keywords": []string{"Sponsored"},
		"deduplicate":      true,
	}, cfg.AdminToken)
	if vfCreate.Code != http.StatusCreated {
		t.Fatalf("create virtual feed failed (%d): %s", vfCreate.Code, vfCreate.Body.String())
	}
	vfXML := doReq("GET", "/vfeeds/ai-curated.xml", nil, "")
	if !strings.Contains(vfXML.Body.String(), "DeepSeek R2") || strings.Contains(vfXML.Body.String(), "Sponsored Ad") {
		t.Fatalf("virtual feed filter mismatch: %s", vfXML.Body.String())
	}

	// Duplicate Virtual Feed name must auto-suffix slug cleanly instead of 500 error
	vfDup := doReq("POST", "/api/v1/vfeeds", map[string]any{"name": "AI Curated"}, cfg.AdminToken)
	if vfDup.Code != http.StatusCreated {
		t.Fatalf("expected duplicate virtual feed name to succeed with unique slug, got %d: %s", vfDup.Code, vfDup.Body.String())
	}

	// FTS5 Full-Text Search (normal + tricky punctuation/operators that previously broke raw MATCH)
	searchRR := doReq("GET", "/api/v1/search?q=DeepSeek", nil, cfg.AdminToken)
	if searchRR.Code != http.StatusOK || !strings.Contains(searchRR.Body.String(), "DeepSeek R2") {
		t.Fatalf("FTS5 search failed (%d): %s", searchRR.Code, searchRR.Body.String())
	}
	trickySearch := doReq("GET", "/api/v1/search?q=C%2B%2B+AI-2026%3Atest%22", nil, cfg.AdminToken)
	if trickySearch.Code != http.StatusOK {
		t.Fatalf("FTS5 special-char search must not error, got %d: %s", trickySearch.Code, trickySearch.Body.String())
	}

	// Encrypted Credential Vault round-trip
	credRR := doReq("POST", "/api/v1/credentials", map[string]any{
		"domain":    "broken.example.com",
		"label":     "Home Tailscale Exit",
		"cookies":   "auth=secret123",
		"proxy_url": "socks5://100.64.0.2:1080",
	}, cfg.AdminToken)
	if credRR.Code != http.StatusOK {
		t.Fatalf("upsert credential failed (%d): %s", credRR.Code, credRR.Body.String())
	}
	// Verify plaintext cookie is NEVER leaked back in list response
	listCreds := doReq("GET", "/api/v1/credentials", nil, cfg.AdminToken)
	if strings.Contains(listCreds.Body.String(), "secret123") {
		t.Fatalf("credential plaintext leaked in API response!")
	}
	// Verify store decrypts properly internally
	storedCred, _ := store.GetCredentialByDomain(context.Background(), "broken.example.com")
	if storedCred == nil || strings.Contains(storedCred.EncryptedBlob, "secret123") {
		t.Fatalf("stored credential was not encrypted!")
	}
}

func TestPanelHTTPSOnlyAndProxySecretEnforcement(t *testing.T) {
	tmpDir := t.TempDir()
	cfg := config.Load()
	cfg.Domain = "rss.secure-example.org"
	cfg.PublicURL = "https://rss.secure-example.org"
	cfg.PanelHTTPSOnly = true
	cfg.TrustProxy = true
	cfg.ProxySecret = "super-secret-caddy-bridge-key"
	cfg.AdminToken = "admin-tok-https"
	cfg.SecretKey = "vault-secret-https"
	cfg.MediaCacheDir = tmpDir
	cfg.SchedulerEnabled = false
	cfg.AllowPrivateNetwork = true

	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()

	vault := crypto.NewVault(cfg.SecretKey)
	mp := media.NewProxy(vault, cfg.PublicURL, cfg.MediaCacheDir, 8)
	l0 := ingest.NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	smtpSrv := ingest.NewNewsletterServer(store, ":0", "in.rss.secure-example.org")
	sched := scheduler.New(cfg, store, vault, l0, nil)
	pm := plugin.NewManager(tmpDir)
	mockUI := fstest.MapFS{
		"index.html": {Data: []byte(`<!doctype html><html><head><link rel="stylesheet" href="/style.css" /></head><body>RSSBar Panel<script src="/app.js"></script></body></html>`)},
		"style.css":  {Data: []byte(`body{color:#000}`)},
		"app.js":     {Data: []byte(`console.log("ok");`)},
	}

	srv := NewServer(cfg, store, vault, mp, l0, smtpSrv, nil, sched, pm, mockUI)
	handler := srv.Handler()

	// 1. Plain HTTP access to Web UI panel MUST be rejected with 426 Upgrade Required.
	reqPlainUI := httptest.NewRequest("GET", "http://rss.secure-example.org/", nil)
	reqPlainUI.Host = "rss.secure-example.org"
	rr := httptest.NewRecorder()
	handler.ServeHTTP(rr, reqPlainUI)
	if rr.Code != http.StatusUpgradeRequired {
		t.Fatalf("expected 426 for plain HTTP panel access, got %d (%s)", rr.Code, rr.Body.String())
	}
	if strings.Contains(rr.Body.String(), "RSSBar Panel") {
		t.Fatalf("panel HTML leaked over plain HTTP!")
	}

	// 2. Plain HTTP access to Admin API MUST be rejected with 426 Upgrade Required.
	reqPlainAPI := httptest.NewRequest("GET", "http://rss.secure-example.org/api/v1/stats", nil)
	reqPlainAPI.Host = "rss.secure-example.org"
	reqPlainAPI.Header.Set("Authorization", "Bearer "+cfg.AdminToken)
	rr = httptest.NewRecorder()
	handler.ServeHTTP(rr, reqPlainAPI)
	if rr.Code != http.StatusUpgradeRequired {
		t.Fatalf("expected 426 for plain HTTP admin API, got %d", rr.Code)
	}

	// 3. Spoofed X-Forwarded-Proto: https WITHOUT valid ProxySecret MUST be rejected (426)!
	reqSpoof := httptest.NewRequest("GET", "http://rss.secure-example.org/", nil)
	reqSpoof.Host = "rss.secure-example.org"
	reqSpoof.Header.Set("X-Forwarded-Proto", "https")
	reqSpoof.Header.Set("X-RSSBar-Proxy-Secret", "wrong-secret")
	rr = httptest.NewRecorder()
	handler.ServeHTTP(rr, reqSpoof)
	if rr.Code != http.StatusUpgradeRequired {
		t.Fatalf("expected 426 when X-RSSBar-Proxy-Secret is invalid, got %d", rr.Code)
	}

	// 4. Valid HTTPS + ProxySecret but wrong Host (e.g. raw VPS IP) MUST be forbidden (403)!
	reqWrongHost := httptest.NewRequest("GET", "http://203.0.113.10/", nil)
	reqWrongHost.Host = "203.0.113.10"
	reqWrongHost.Header.Set("X-Forwarded-Proto", "https")
	reqWrongHost.Header.Set("X-RSSBar-Proxy-Secret", cfg.ProxySecret)
	rr = httptest.NewRecorder()
	handler.ServeHTTP(rr, reqWrongHost)
	if rr.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for raw IP / mismatched Host header, got %d", rr.Code)
	}

	// 5. Valid Caddy HTTPS proxy headers + matching domain MUST succeed with strict HSTS & CSP headers!
	reqValidUI := httptest.NewRequest("GET", "http://rss.secure-example.org/", nil)
	reqValidUI.Host = "rss.secure-example.org"
	reqValidUI.Header.Set("X-Forwarded-Proto", "https")
	reqValidUI.Header.Set("X-RSSBar-Proxy-Secret", cfg.ProxySecret)
	rr = httptest.NewRecorder()
	handler.ServeHTTP(rr, reqValidUI)
	if rr.Code != http.StatusOK || !strings.Contains(rr.Body.String(), "RSSBar Panel") {
		t.Fatalf("expected 200 with panel HTML over verified HTTPS proxy, got %d (%s)", rr.Code, rr.Body.String())
	}
	if !strings.Contains(rr.Header().Get("Strict-Transport-Security"), "max-age=") {
		t.Fatalf("missing Strict-Transport-Security header on HTTPS response")
	}
	if !strings.Contains(rr.Header().Get("Content-Security-Policy"), "script-src 'self'") {
		t.Fatalf("missing Content-Security-Policy header on panel response")
	}
	if rr.Header().Get("X-Frame-Options") != "DENY" {
		t.Fatalf("expected X-Frame-Options: DENY, got %q", rr.Header().Get("X-Frame-Options"))
	}
	if !strings.Contains(rr.Header().Get("Cache-Control"), "no-store") {
		t.Fatalf("expected no-store Cache-Control on index.html to prevent stale asset mismatch, got %q", rr.Header().Get("Cache-Control"))
	}
	if !strings.Contains(rr.Body.String(), `/style.css?v=`) || !strings.Contains(rr.Body.String(), `/app.js?v=`) {
		t.Fatalf("expected SHA-256 versioned asset URLs in index.html, got %s", rr.Body.String())
	}

	// Verify bare /style.css uses no-cache + ETag while versioned /style.css?v=<hash> uses immutable caching.
	reqCSS := httptest.NewRequest("GET", "http://rss.secure-example.org/style.css", nil)
	reqCSS.Host = "rss.secure-example.org"
	reqCSS.Header.Set("X-Forwarded-Proto", "https")
	reqCSS.Header.Set("X-RSSBar-Proxy-Secret", cfg.ProxySecret)
	rrCSS := httptest.NewRecorder()
	handler.ServeHTTP(rrCSS, reqCSS)
	if rrCSS.Code != http.StatusOK || !strings.Contains(rrCSS.Header().Get("Cache-Control"), "no-cache") || rrCSS.Header().Get("ETag") == "" {
		t.Fatalf("expected 200 + no-cache + ETag on bare /style.css, got code=%d cc=%q etag=%q", rrCSS.Code, rrCSS.Header().Get("Cache-Control"), rrCSS.Header().Get("ETag"))
	}
	ver := strings.Trim(rrCSS.Header().Get("ETag"), `"`)
	reqCSSVer := httptest.NewRequest("GET", "http://rss.secure-example.org/style.css?v="+ver, nil)
	reqCSSVer.Host = "rss.secure-example.org"
	reqCSSVer.Header.Set("X-Forwarded-Proto", "https")
	reqCSSVer.Header.Set("X-RSSBar-Proxy-Secret", cfg.ProxySecret)
	rrCSSVer := httptest.NewRecorder()
	handler.ServeHTTP(rrCSSVer, reqCSSVer)
	if rrCSSVer.Code != http.StatusOK || !strings.Contains(rrCSSVer.Header().Get("Cache-Control"), "immutable") {
		t.Fatalf("expected immutable Cache-Control on versioned /style.css?v=%s, got %q", ver, rrCSSVer.Header().Get("Cache-Control"))
	}

	// 6. Direct TLS (r.TLS != nil) with valid domain + Admin API + strict CORS check
	reqDirectTLS := httptest.NewRequest("GET", "https://rss.secure-example.org/api/v1/stats", nil)
	reqDirectTLS.Host = "rss.secure-example.org"
	reqDirectTLS.TLS = &tls.ConnectionState{}
	reqDirectTLS.Header.Set("Authorization", "Bearer "+cfg.AdminToken)
	reqDirectTLS.Header.Set("Origin", "https://evil.attacker.example")
	rr = httptest.NewRecorder()
	handler.ServeHTTP(rr, reqDirectTLS)
	if rr.Code != http.StatusOK {
		t.Fatalf("expected 200 for direct TLS admin API, got %d", rr.Code)
	}
	if got := rr.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Fatalf("untrusted Origin must NOT receive Access-Control-Allow-Origin in HTTPS-only mode, got %q", got)
	}

	// 7. Internal /health endpoint remains reachable for container healthchecks and advertises panel_https_only
	reqHealth := httptest.NewRequest("GET", "http://127.0.0.1:8080/health", nil)
	rr = httptest.NewRecorder()
	handler.ServeHTTP(rr, reqHealth)
	if rr.Code != http.StatusOK {
		t.Fatalf("expected 200 on internal /health, got %d", rr.Code)
	}
	if !strings.Contains(rr.Body.String(), `"panel_https_only":true`) {
		t.Fatalf("expected panel_https_only:true in /health, got %s", rr.Body.String())
	}
	if !strings.Contains(rr.Header().Get("Content-Security-Policy"), "") {
		// Verify /stats includes 12 hourly activity buckets & /social/status returns x_channels over HTTPS.
	}
	reqSocial := httptest.NewRequest("GET", "https://rss.secure-example.org/api/v1/social/status", nil)
	reqSocial.Host = "rss.secure-example.org"
	reqSocial.TLS = &tls.ConnectionState{}
	reqSocial.Header.Set("Authorization", "Bearer "+cfg.AdminToken)
	rrSocial := httptest.NewRecorder()
	handler.ServeHTTP(rrSocial, reqSocial)
	if rrSocial.Code != http.StatusOK || !strings.Contains(rrSocial.Body.String(), `"x_channels"`) || !strings.Contains(rrSocial.Body.String(), `"telegram_channels"`) || !strings.Contains(rrSocial.Body.String(), `"id":"telegram"`) {
		t.Fatalf("expected 200 with x_channels and telegram_channels on /api/v1/social/status, got %d (%s)", rrSocial.Code, rrSocial.Body.String())
	}

	reqStats := httptest.NewRequest("GET", "https://rss.secure-example.org/api/v1/stats", nil)
	reqStats.Host = "rss.secure-example.org"
	reqStats.TLS = &tls.ConnectionState{}
	reqStats.Header.Set("Authorization", "Bearer "+cfg.AdminToken)
	rrStats := httptest.NewRecorder()
	handler.ServeHTTP(rrStats, reqStats)
	if rrStats.Code != http.StatusOK {
		t.Fatalf("expected 200 on /api/v1/stats, got %d", rrStats.Code)
	}
	var st db.DashboardStats
	if err := json.Unmarshal(rrStats.Body.Bytes(), &st); err != nil {
		t.Fatalf("unmarshal stats: %v", err)
	}
	if len(st.HourlyActivity) != 12 {
		t.Fatalf("expected 12 hourly activity buckets, got %d", len(st.HourlyActivity))
	}
}

func TestVisualCustomSubscriptionFlow(t *testing.T) {
	tmpDir := t.TempDir()
	mockWorker := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/v1/visual/snapshot":
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]any{
				"ok":            true,
				"url":           "https://portal.example.org/news",
				"final_url":     "https://portal.example.org/news",
				"title":         "Example Tech Portal",
				"description":   "Curated tech articles",
				"level_used":    "L1",
				"status_code":   200,
				"snapshot_html": `<!doctype html><html><body><article class="card"><h2><a href="https://portal.example.org/p/1">First Visual Article</a></h2><img src="http://img.example.org/pic.jpg" /></article></body></html>`,
				"raw_html":      `<article class="card"><h2><a href="/p/1">First Visual Article</a></h2></article>`,
				"suggested_item_selector": "article.card",
				"suggested_fields": map[string]map[string]string{
					"title": {"path": "h2 a"},
					"link":  {"path": "h2 a", "attr": "href"},
				},
				"suggested_items": []map[string]any{
					{
						"guid":          "https://portal.example.org/p/1",
						"canonical_url": "https://portal.example.org/p/1",
						"title":         "First Visual Article",
						"summary":       "Picked visually in the canvas.",
						"published_at":  "2026-12-13T10:00:00Z",
					},
				},
				"suggested_recipe_yaml": "id: portal\nversion: 1\nmatch:\n  url: https://portal.example.org/news\nextract:\n  strategy: adaptive_dom\n  item_selector: article.card\n",
			})
		case "/v1/visual/extract":
			var body map[string]any
			_ = json.NewDecoder(r.Body).Decode(&body)
			if body["raw_html"] == "" {
				t.Errorf("expected cached raw_html to be forwarded to worker /v1/visual/extract")
			}
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]any{
				"ok": true,
				"items": []map[string]any{
					{
						"guid":          "https://portal.example.org/p/1",
						"canonical_url": "https://portal.example.org/p/1",
						"title":         "First Visual Article",
						"summary":       "Picked visually in the canvas.",
						"published_at":  "2026-12-13T10:00:00Z",
					},
				},
				"recipe_yaml": "id: portal\nversion: 1\nmatch:\n  url: https://portal.example.org/news\nfetch:\n  min_level: L1\nextract:\n  strategy: adaptive_dom\n  item_selector: article.card\n  fields:\n    title:\n      path: h2 a\n    link:\n      path: h2 a\n      attr: href\n",
			})
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer mockWorker.Close()

	cfg := config.Load()
	cfg.PublicURL = "https://rss.visual-test.org"
	cfg.PanelHTTPSOnly = false
	cfg.AdminToken = "visual-admin-token"
	cfg.SecretKey = "visual-vault-secret"
	cfg.MediaCacheDir = tmpDir
	cfg.SchedulerEnabled = false
	cfg.AllowPrivateNetwork = true

	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()

	vault := crypto.NewVault(cfg.SecretKey)
	mp := media.NewProxy(vault, cfg.PublicURL, cfg.MediaCacheDir, 8)
	l0 := ingest.NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	smtpSrv := ingest.NewNewsletterServer(store, ":0", "in.visual-test.org")
	wc := workerclient.New(mockWorker.URL, "", 5*time.Second)
	sched := scheduler.New(cfg, store, vault, l0, wc)
	pm := plugin.NewManager(tmpDir)

	srv := NewServer(cfg, store, vault, mp, l0, smtpSrv, wc, sched, pm, nil)
	handler := srv.Handler()

	// 1. POST /api/v1/visual/snapshot
	snapReqBody, _ := json.Marshal(map[string]any{"url": "https://portal.example.org/news"})
	snapReq := httptest.NewRequest("POST", "/api/v1/visual/snapshot", bytes.NewReader(snapReqBody))
	snapReq.Header.Set("Authorization", "Bearer "+cfg.AdminToken)
	snapReq.Header.Set("Content-Type", "application/json")
	snapRR := httptest.NewRecorder()
	handler.ServeHTTP(snapRR, snapReq)
	if snapRR.Code != http.StatusOK {
		t.Fatalf("visual snapshot failed: %d %s", snapRR.Code, snapRR.Body.String())
	}
	var snapOut struct {
		OK              bool   `json:"ok"`
		SessionID       string `json:"session_id"`
		FrameURL        string `json:"frame_url"`
		SuggestedRSSXML string `json:"suggested_rss_xml"`
	}
	if err := json.Unmarshal(snapRR.Body.Bytes(), &snapOut); err != nil || !snapOut.OK || snapOut.SessionID == "" {
		t.Fatalf("unexpected snapshot response: %s", snapRR.Body.String())
	}
	if !strings.Contains(snapOut.SuggestedRSSXML, "<rss") || !strings.Contains(snapOut.SuggestedRSSXML, "First Visual Article") {
		t.Fatalf("expected valid suggested RSS 2.0 XML, got: %s", snapOut.SuggestedRSSXML)
	}

	// 2a. Unsigned visual frame URL MUST be rejected (403) + Referrer-Policy: no-referrer!
	unsignedReq := httptest.NewRequest("GET", "/api/v1/visual/frame/"+snapOut.SessionID, nil)
	unsignedRR := httptest.NewRecorder()
	handler.ServeHTTP(unsignedRR, unsignedReq)
	if unsignedRR.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for unsigned visual frame URL, got %d", unsignedRR.Code)
	}

	// 2b. Signed GET /api/v1/visual/frame/{id}?exp=...&sig=... must enforce script-src 'none', SAMEORIGIN & no-referrer
	frameReq := httptest.NewRequest("GET", snapOut.FrameURL, nil)
	frameRR := httptest.NewRecorder()
	handler.ServeHTTP(frameRR, frameReq)
	if frameRR.Code != http.StatusOK {
		t.Fatalf("visual frame failed: %d", frameRR.Code)
	}
	if frameRR.Header().Get("X-Frame-Options") != "SAMEORIGIN" || frameRR.Header().Get("Referrer-Policy") != "no-referrer" {
		t.Fatalf("expected SAMEORIGIN + no-referrer on visual frame, got XFO=%q RP=%q", frameRR.Header().Get("X-Frame-Options"), frameRR.Header().Get("Referrer-Policy"))
	}
	// Verify Admin API NEVER returns Access-Control-Allow-Origin: *
	if snapRR.Header().Get("Access-Control-Allow-Origin") == "*" {
		t.Fatalf("Admin API must NEVER emit Access-Control-Allow-Origin: *")
	}
	csp := frameRR.Header().Get("Content-Security-Policy")
	if !strings.Contains(csp, "script-src 'none'") || !strings.Contains(csp, "frame-ancestors 'self'") {
		t.Fatalf("expected strict script-free CSP on visual frame, got %q", csp)
	}
	if !strings.Contains(frameRR.Body.String(), "First Visual Article") {
		t.Fatalf("visual frame missing expected HTML content")
	}

	// 3. POST /api/v1/visual/preview returns server-verified items, recipe_yaml, and RSS 2.0 XML
	prevBody, _ := json.Marshal(map[string]any{
		"session_id":    snapOut.SessionID,
		"item_selector": "article.card",
		"fields":        map[string]map[string]string{"title": {"path": "h2 a"}},
	})
	prevReq := httptest.NewRequest("POST", "/api/v1/visual/preview", bytes.NewReader(prevBody))
	prevReq.Header.Set("Authorization", "Bearer "+cfg.AdminToken)
	prevReq.Header.Set("Content-Type", "application/json")
	prevRR := httptest.NewRecorder()
	handler.ServeHTTP(prevRR, prevReq)
	if prevRR.Code != http.StatusOK {
		t.Fatalf("visual preview failed: %d %s", prevRR.Code, prevRR.Body.String())
	}
	var prevOut struct {
		OK         bool                        `json:"ok"`
		Items      []workerclient.WorkerItem   `json:"items"`
		RecipeYAML string                      `json:"recipe_yaml"`
		RSSXML     string                      `json:"rss_xml"`
	}
	if err := json.Unmarshal(prevRR.Body.Bytes(), &prevOut); err != nil || !prevOut.OK || len(prevOut.Items) != 1 {
		t.Fatalf("unexpected visual preview response: %s", prevRR.Body.String())
	}
	if !strings.Contains(prevOut.RSSXML, "<rss") || !strings.Contains(prevOut.RSSXML, "First Visual Article") {
		t.Fatalf("expected valid RSS 2.0 XML in preview response, got: %s", prevOut.RSSXML)
	}
}

func TestTranslationEngineAPIBilingualAndTranslatedOnlyFeeds(t *testing.T) {
	tmpDir := t.TempDir()
	llmCalls := 0
	mockLLM := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		llmCalls++
		if r.Header.Get("Authorization") != "Bearer sk-ultra-secret-translate-key" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		var req struct {
			Messages []struct {
				Content string `json:"content"`
			} `json:"messages"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		var inputs []string
		_ = json.Unmarshal([]byte(req.Messages[1].Content), &inputs)
		outs := make([]string, len(inputs))
		for i, s := range inputs {
			outs[i] = "中文译文：" + s
		}
		arrBytes, _ := json.Marshal(outs)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"choices": []map[string]any{
				{"message": map[string]string{"content": string(arrBytes)}},
			},
		})
	}))
	defer mockLLM.Close()

	cfg := config.Load()
	cfg.PublicURL = "https://rss.tr-test.org"
	cfg.PanelHTTPSOnly = false
	cfg.AdminToken = "tr-admin-tok"
	cfg.SecretKey = "tr-vault-secret"
	cfg.MediaCacheDir = tmpDir
	cfg.SchedulerEnabled = false
	cfg.AllowPrivateNetwork = true

	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()

	vault := crypto.NewVault(cfg.SecretKey)
	mp := media.NewProxy(vault, cfg.PublicURL, cfg.MediaCacheDir, 8)
	l0 := ingest.NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	smtpSrv := ingest.NewNewsletterServer(store, ":0", "in.tr-test.org")
	sched := scheduler.New(cfg, store, vault, l0, nil)
	pm := plugin.NewManager(tmpDir)

	srv := NewServer(cfg, store, vault, mp, l0, smtpSrv, nil, sched, pm, nil)
	handler := srv.Handler()

	doAuth := func(method, path string, body any) *httptest.ResponseRecorder {
		var rdr *bytes.Reader
		if body != nil {
			b, _ := json.Marshal(body)
			rdr = bytes.NewReader(b)
		} else {
			rdr = bytes.NewReader(nil)
		}
		req := httptest.NewRequest(method, path, rdr)
		req.Header.Set("Authorization", "Bearer "+cfg.AdminToken)
		req.Header.Set("Content-Type", "application/json")
		rr := httptest.NewRecorder()
		handler.ServeHTTP(rr, req)
		return rr
	}

	// 1. Import encrypted LLM translator & verify key is NEVER leaked back
	createTr := doAuth("POST", "/api/v1/translators", map[string]any{
		"name":                "DeepSeek Primary",
		"provider":            "llm",
		"base_url":            mockLLM.URL + "/v1",
		"model":               "deepseek-chat",
		"api_key":             "sk-ultra-secret-translate-key",
		"default_target_lang": "zh-CN",
		"is_default":          true,
	})
	if createTr.Code != http.StatusOK {
		t.Fatalf("create translator failed: %d %s", createTr.Code, createTr.Body.String())
	}
	var trResp struct {
		Translator db.Translator `json:"translator"`
	}
	_ = json.Unmarshal(createTr.Body.Bytes(), &trResp)
	if trResp.Translator.ID == "" || !trResp.Translator.HasAPIKey {
		t.Fatalf("unexpected translator response: %s", createTr.Body.String())
	}

	listTr := doAuth("GET", "/api/v1/translators", nil)
	if strings.Contains(listTr.Body.String(), "sk-ultra-secret-translate-key") {
		t.Fatalf("plaintext translator API key leaked in GET /api/v1/translators!")
	}

	// 2. Test live connectivity by saved translator_id
	testTr := doAuth("POST", "/api/v1/translators/test", map[string]any{
		"translator_id": trResp.Translator.ID,
		"sample_text":   "Hello world",
	})
	if testTr.Code != http.StatusOK || !strings.Contains(testTr.Body.String(), "中文译文：Hello world") {
		t.Fatalf("translator connectivity test failed: %d %s", testTr.Code, testTr.Body.String())
	}

	// 2b. SSRF / secret exfiltration check: overriding base_url while reusing saved translator_id key MUST fail (400)!
	evilTest := doAuth("POST", "/api/v1/translators/test", map[string]any{
		"translator_id": trResp.Translator.ID,
		"base_url":      "https://attacker.example/v1",
	})
	if evilTest.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when overriding base_url on saved translator without new api_key, got %d %s", evilTest.Code, evilTest.Body.String())
	}

	// 2c. Partial Azure secret edit (changing only region) MUST preserve saved api_key!
	azCreate := doAuth("POST", "/api/v1/translators", map[string]any{
		"name":     "Azure Test",
		"provider": "azure",
		"api_key":  "az-secret-key-999",
		"region":   "eastasia",
	})
	var azResp struct {
		Translator db.Translator `json:"translator"`
	}
	_ = json.Unmarshal(azCreate.Body.Bytes(), &azResp)
	_ = doAuth("POST", "/api/v1/translators", map[string]any{
		"id":       azResp.Translator.ID,
		"name":     "Azure Test Renamed",
		"provider": "azure",
		"region":   "westus",
	})
	azSaved, _ := store.GetTranslator(context.Background(), azResp.Translator.ID)
	azDec, _ := srv.translator.DecryptSecret(azSaved.EncryptedSecret)
	if azDec.APIKey != "az-secret-key-999" || azDec.Region != "westus" {
		t.Fatalf("partial Azure edit wiped secret! got key=%q region=%q", azDec.APIKey, azDec.Region)
	}

	// 3. Create 2 RSS sources: enable translation ONLY on Source A, leave Source B untouched
	srcA := &db.Source{Name: "Feed Alpha", Slug: "feed-alpha", URL: "https://alpha.example/rss", Enabled: true}
	srcB := &db.Source{Name: "Feed Beta", Slug: "feed-beta", URL: "https://beta.example/rss", Enabled: true}
	_ = store.CreateSource(context.Background(), srcA, "initial")
	_ = store.CreateSource(context.Background(), srcB, "initial")
	_, _ = store.UpsertItems(context.Background(), srcA.ID, []db.Item{{
		GUID: "a1", CanonicalURL: "https://alpha.example/1",
		Title: "AI Systems Architecture", Summary: "Deep systems design notes.",
		ContentHTML: "<p>Deep systems design notes.</p>", ContentText: "Deep systems design notes.",
		PublishedAt: time.Now().UTC(),
	}})
	_, _ = store.UpsertItems(context.Background(), srcB.ID, []db.Item{{
		GUID: "b1", CanonicalURL: "https://beta.example/1",
		Title: "Untranslated English Post", Summary: "Should stay original.",
		ContentHTML: "<p>Should stay original.</p>", ContentText: "Should stay original.",
		PublishedAt: time.Now().UTC(),
	}})

	// Enable bilingual mode on Source A
	enRes := doAuth("PUT", "/api/v1/sources/"+srcA.ID+"/translation", map[string]any{
		"enabled":        true,
		"translator_id":  trResp.Translator.ID,
		"target_lang":    "zh-CN",
		"mode":           "bilingual",
		"translate_body": true,
	})
	if enRes.Code != http.StatusOK {
		t.Fatalf("enable source translation failed: %d %s", enRes.Code, enRes.Body.String())
	}

	// Trigger immediate translation on Source A
	callsBefore := llmCalls
	runRes := doAuth("POST", "/api/v1/sources/"+srcA.ID+"/translate", map[string]any{"limit": 10})
	if runRes.Code != http.StatusOK || !strings.Contains(runRes.Body.String(), `"translated":1`) {
		t.Fatalf("trigger source translate failed: %d %s", runRes.Code, runRes.Body.String())
	}
	if llmCalls-callsBefore != 1 {
		t.Fatalf("expected 1 LLM call for Source A, got %d", llmCalls-callsBefore)
	}

	// 4. Verify Source A RSS 2.0 XML renders BILINGUAL, while Source B remains 100% original!
	feedAReq := httptest.NewRequest("GET", "/feeds/feed-alpha.xml", nil)
	feedARR := httptest.NewRecorder()
	handler.ServeHTTP(feedARR, feedAReq)
	if feedARR.Code != http.StatusOK {
		t.Fatalf("GET /feeds/feed-alpha.xml failed: %d", feedARR.Code)
	}
	etagBi := feedARR.Header().Get("ETag")
	xmlBi := feedARR.Body.String()
	if !strings.Contains(xmlBi, "中文译文：AI Systems Architecture | AI Systems Architecture") {
		t.Fatalf("expected bilingual RSS title, got:\n%s", xmlBi)
	}
	if !strings.Contains(xmlBi, "Deep systems design notes.") || !strings.Contains(xmlBi, "中文译文：Deep systems design notes.") {
		t.Fatalf("expected bilingual RSS body, got:\n%s", xmlBi)
	}

	feedBReq := httptest.NewRequest("GET", "/feeds/feed-beta.xml", nil)
	feedBRR := httptest.NewRecorder()
	handler.ServeHTTP(feedBRR, feedBReq)
	if strings.Contains(feedBRR.Body.String(), "中文译文") || !strings.Contains(feedBRR.Body.String(), "Untranslated English Post") {
		t.Fatalf("Source B should NOT be translated, got:\n%s", feedBRR.Body.String())
	}

	// 5. Switch Source A to translated_only -> instant 0-LLM-call mode switch & fresh ETag!
	_ = doAuth("PUT", "/api/v1/sources/"+srcA.ID+"/translation", map[string]any{
		"enabled":        true,
		"translator_id":  trResp.Translator.ID,
		"target_lang":    "zh-CN",
		"mode":           "translated_only",
		"translate_body": true,
	})
	feedAOnlyRR := httptest.NewRecorder()
	handler.ServeHTTP(feedAOnlyRR, httptest.NewRequest("GET", "/feeds/feed-alpha.xml", nil))
	if feedAOnlyRR.Header().Get("ETag") == etagBi {
		t.Fatalf("expected ETag to update after switching bilingual -> translated_only")
	}
	xmlOnly := feedAOnlyRR.Body.String()
	if !strings.Contains(xmlOnly, "<title>中文译文：AI Systems Architecture</title>") {
		t.Fatalf("expected translated-only RSS title, got:\n%s", xmlOnly)
	}
	if strings.Contains(xmlOnly, "rssbar-tr-bi") {
		t.Fatalf("translated-only RSS must not render bilingual blocks:\n%s", xmlOnly)
	}
	if llmCalls-callsBefore != 1 {
		t.Fatalf("switching bilingual <-> translated_only must make 0 extra LLM calls, got %d", llmCalls-callsBefore)
	}
}

func TestExternalRSSProbeImportTranslateAndOPMLBatch(t *testing.T) {
	// 1. Upstream mock site exposing:
	//    - /rss.xml (direct RSS 2.0)
	//    - /atom.xml (Atom 1.0)
	//    - /site (HTML homepage declaring 2 official <link rel="alternate"> feeds)
	//    - /protected.xml (returns 403 to Go L0 -> triggers L1 Worker fallback!)
	var upstreamBase string
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/rss.xml":
			w.Header().Set("Content-Type", "application/rss+xml")
			_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>Global AI Dispatch</title>
  <link>https://ai.example.org</link>
  <description>Official engineering feed</description>
  <item>
    <title>Fast Kernel Scheduling</title>
    <link>https://ai.example.org/kernel</link>
    <guid>kern-1</guid>
    <pubDate>Sun, 13 Dec 2026 08:00:00 +0000</pubDate>
    <description><![CDATA[<p>Low latency inference on edge devices.</p>]]></description>
  </item>
</channel></rss>`))
		case "/atom.xml":
			w.Header().Set("Content-Type", "application/atom+xml")
			_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Global AI Atom</title>
  <id>tag:ai.example.org,2026:atom</id>
  <updated>2026-12-13T09:00:00Z</updated>
  <entry>
    <title>Atom Release Notes</title>
    <id>atom-1</id>
    <link href="https://ai.example.org/atom-1" />
    <updated>2026-12-13T09:00:00Z</updated>
    <summary>Clean Atom entry body.</summary>
  </entry>
</feed>`))
		case "/site":
			w.Header().Set("Content-Type", "text/html")
			_, _ = fmt.Fprintf(w, `<html><head><title>AI Org</title>
				<link rel="alternate" type="application/rss+xml" title="Main RSS" href="%s/rss.xml" />
				<link rel="alternate" type="application/atom+xml" title="Atom Feed" href="%s/atom.xml" />
			</head><body>Welcome</body></html>`, upstreamBase, upstreamBase)
		case "/protected.xml":
			w.WriteHeader(http.StatusForbidden)
			_, _ = w.Write([]byte("blocked by TLS check"))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer upstream.Close()
	upstreamBase = upstream.URL

	// 2. Mock Python Worker for L1 fallback test
	mockWorker := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/v1/fetch" {
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]any{
				"status":     "ok",
				"level_used": "L1",
				"items": []map[string]any{{
					"guid":          "prot-1",
					"canonical_url": "https://protected.example/1",
					"title":         "WAF Bypassed RSS Entry",
					"summary":       "Fetched via L1 curl_cffi TLS impersonation",
					"content_html":  "<p>Fetched via L1 curl_cffi TLS impersonation</p>",
					"content_text":  "Fetched via L1 curl_cffi TLS impersonation",
				}},
			})
			return
		}
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"status":"ok"}`))
	}))
	defer mockWorker.Close()

	// 3. Mock OpenAI-compatible Translation Server
	mockLLM := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Messages []struct {
				Content string `json:"content"`
			} `json:"messages"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		var items []string
		_ = json.Unmarshal([]byte(body.Messages[len(body.Messages)-1].Content), &items)
		out := make([]string, len(items))
		for i, s := range items {
			out[i] = "译文：" + s
		}
		trJSON, _ := json.Marshal(map[string]any{"translations": out})
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"choices": []map[string]any{{"message": map[string]any{"content": string(trJSON)}}},
		})
	}))
	defer mockLLM.Close()

	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer store.Close()

	tmpDir := t.TempDir()
	cfg := config.Load()
	cfg.AdminToken = "test-rss-import-token"
	cfg.SecretKey = "test-rss-import-vault-secret"
	cfg.PublicURL = "https://rssbar.local"
	cfg.Domain = "rssbar.local"
	cfg.MediaCacheDir = tmpDir
	cfg.PanelHTTPSOnly = false
	cfg.SchedulerEnabled = false
	cfg.AllowPrivateNetwork = true

	vault := crypto.NewVault(cfg.SecretKey)
	mp := media.NewProxy(vault, cfg.PublicURL, cfg.MediaCacheDir, 8)
	l0 := ingest.NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	wc := workerclient.New(mockWorker.URL, "", 10*time.Second)
	sched := scheduler.New(cfg, store, vault, l0, wc)
	srv := NewServer(cfg, store, vault, mp, l0, nil, wc, sched, plugin.NewManager(tmpDir), nil)
	handler := srv.Handler()

	doAuth := func(method, path string, payload any) *httptest.ResponseRecorder {
		var bodyReader io.Reader
		if payload != nil {
			b, _ := json.Marshal(payload)
			bodyReader = bytes.NewReader(b)
		}
		req := httptest.NewRequest(method, path, bodyReader)
		req.Header.Set("Authorization", "Bearer test-rss-import-token")
		req.Header.Set("Content-Type", "application/json")
		rr := httptest.NewRecorder()
		handler.ServeHTTP(rr, req)
		return rr
	}

	// Register a default translator
	trCreate := doAuth("POST", "/api/v1/translators", map[string]any{
		"name":       "Test LLM",
		"provider":   "llm",
		"base_url":   mockLLM.URL + "/v1",
		"model":      "deepseek-chat",
		"api_key":    "sk-test-import",
		"is_default": true,
	})
	if trCreate.Code != http.StatusOK {
		t.Fatalf("create translator failed: %d %s", trCreate.Code, trCreate.Body.String())
	}

	// A. Self-loop protection: importing RSSBar's own /feeds/... URL MUST be rejected
	loopRes := doAuth("POST", "/api/v1/rss/probe", map[string]any{
		"url": "https://rssbar.local/feeds/anything.xml",
	})
	if !strings.Contains(loopRes.Body.String(), `"ok":false`) || !strings.Contains(loopRes.Body.String(), "循环抓取") {
		t.Fatalf("expected self-loop rejection, got: %s", loopRes.Body.String())
	}

	// B. Multi-feed HTML homepage auto-discovery
	siteProbe := doAuth("POST", "/api/v1/rss/probe", map[string]any{"url": upstreamBase + "/site"})
	var sp struct {
		OK              bool                   `json:"ok"`
		FeedURL         string                 `json:"feed_url"`
		Title           string                 `json:"title"`
		FeedType        string                 `json:"feed_type"`
		DiscoveredFeeds []ingest.FeedCandidate `json:"discovered_feeds"`
	}
	_ = json.Unmarshal(siteProbe.Body.Bytes(), &sp)
	if !sp.OK || sp.FeedURL != upstreamBase+"/rss.xml" || sp.FeedType != "rss" || len(sp.DiscoveredFeeds) != 2 {
		t.Fatalf("unexpected multi-feed probe outcome: %+v (%s)", sp, siteProbe.Body.String())
	}

	// C. L0 403 -> automatic L1 Worker fallback!
	protProbe := doAuth("POST", "/api/v1/rss/probe", map[string]any{"url": upstreamBase + "/protected.xml"})
	if !strings.Contains(protProbe.Body.String(), `"ok":true`) || !strings.Contains(protProbe.Body.String(), `"level_used":"L1"`) || !strings.Contains(protProbe.Body.String(), "WAF Bypassed RSS Entry") {
		t.Fatalf("expected L1 Worker fallback on 403 RSS feed, got: %s", protProbe.Body.String())
	}

	// D. Single RSS Import WITH immediate Bilingual Translation -> brand-new translated RSS URL!
	impRes := doAuth("POST", "/api/v1/rss/import", map[string]any{
		"url":         upstreamBase + "/rss.xml",
		"name":        "AI 工程精选",
		"slug":        "ai-dispatch-cn",
		"proxy_media": true,
		"translation": map[string]any{
			"enabled":        true,
			"target_lang":    "zh-CN",
			"mode":           "bilingual",
			"translate_body": true,
			"translate_now":  true,
		},
	})
	if impRes.Code != http.StatusCreated {
		t.Fatalf("POST /api/v1/rss/import failed: %d %s", impRes.Code, impRes.Body.String())
	}
	if !strings.Contains(impRes.Body.String(), "https://rssbar.local/feeds/ai-dispatch-cn.xml") || !strings.Contains(impRes.Body.String(), `"translated":1`) {
		t.Fatalf("unexpected import+translate response: %s", impRes.Body.String())
	}

	// Verify the newly created public RSS 2.0 URL serves bilingual translated XML immediately!
	newFeedRR := httptest.NewRecorder()
	handler.ServeHTTP(newFeedRR, httptest.NewRequest("GET", "/feeds/ai-dispatch-cn.xml", nil))
	if newFeedRR.Code != http.StatusOK {
		t.Fatalf("GET /feeds/ai-dispatch-cn.xml failed: %d", newFeedRR.Code)
	}
	newXML := newFeedRR.Body.String()
	if !strings.Contains(newXML, "译文：Fast Kernel Scheduling | Fast Kernel Scheduling") || !strings.Contains(newXML, "译文：Low latency inference on edge devices.") {
		t.Fatalf("newly generated RSS link did not serve bilingual translated content:\n%s", newXML)
	}

	// Verify re-probing the same RSS URL detects existing_source!
	dupProbe := doAuth("POST", "/api/v1/rss/probe", map[string]any{"url": upstreamBase + "/rss.xml"})
	if !strings.Contains(dupProbe.Body.String(), `"slug":"ai-dispatch-cn"`) {
		t.Fatalf("expected existing_source detection on re-probe, got: %s", dupProbe.Body.String())
	}

	// E. OPML Parse & Batch Import (1 duplicate skipped + 1 new Atom imported!)
	opmlBody := fmt.Sprintf(`<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0"><body>
  <outline text="AI">
    <outline text="Existing RSS" xmlUrl="%s/rss.xml" />
    <outline text="Brand New Atom" xmlUrl="%s/atom.xml" />
  </outline>
</body></opml>`, upstreamBase, upstreamBase)

	parseRes := doAuth("POST", "/api/v1/rss/opml/parse", map[string]any{"content": opmlBody})
	if parseRes.Code != http.StatusOK || !strings.Contains(parseRes.Body.String(), `"existing_count":1`) || !strings.Contains(parseRes.Body.String(), `"total":2`) {
		t.Fatalf("POST /api/v1/rss/opml/parse unexpected response: %d %s", parseRes.Code, parseRes.Body.String())
	}

	batchRes := doAuth("POST", "/api/v1/rss/import/batch", map[string]any{
		"skip_existing": true,
		"feeds": []map[string]any{
			{"name": "Existing RSS", "url": upstreamBase + "/rss.xml"},
			{"name": "Brand New Atom", "url": upstreamBase + "/atom.xml", "category": "AI"},
		},
		"translation": map[string]any{
			"enabled":       true,
			"target_lang":   "zh-CN",
			"mode":          "translated_only",
			"translate_now": false,
		},
	})
	if batchRes.Code != http.StatusOK {
		t.Fatalf("POST /api/v1/rss/import/batch failed: %d %s", batchRes.Code, batchRes.Body.String())
	}
	var bResp struct {
		Imported int `json:"imported"`
		Skipped  int `json:"skipped"`
		Failed   int `json:"failed"`
	}
	_ = json.Unmarshal(batchRes.Body.Bytes(), &bResp)
	if bResp.Imported != 1 || bResp.Skipped != 1 || bResp.Failed != 0 {
		t.Fatalf("expected imported=1 skipped=1 failed=0, got %+v (%s)", bResp, batchRes.Body.String())
	}
}

func TestUpdatePollIntervalRecalculatesNextFetchAndWakesScheduler(t *testing.T) {
	var hits atomic.Int32
	feedSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := hits.Add(1)
		w.Header().Set("Content-Type", "application/rss+xml; charset=utf-8")
		_, _ = fmt.Fprintf(w, `<?xml version="1.0"?><rss version="2.0"><channel><title>Live Poll</title><item><title>Entry %d</title><link>https://poll.test/%d</link><guid>p-%d</guid></item></channel></rss>`, n, n, n)
	}))
	defer feedSrv.Close()

	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer store.Close()

	tmpDir := t.TempDir()
	cfg := config.Load()
	cfg.AdminToken = "poll-tok"
	cfg.SecretKey = "poll-secret"
	cfg.PublicURL = "http://127.0.0.1:18088"
	cfg.PanelHTTPSOnly = false
	cfg.SchedulerEnabled = true
	cfg.SchedulerTick = 10 * time.Second // long enough to prove TriggerNow wakes immediately!
	cfg.DomainMinInterval = 0
	cfg.MediaCacheDir = tmpDir
	cfg.AllowPrivateNetwork = true

	vault := crypto.NewVault(cfg.SecretKey)
	mp := media.NewProxy(vault, cfg.PublicURL, cfg.MediaCacheDir, 8)
	l0 := ingest.NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	sched := scheduler.New(cfg, store, vault, l0, nil)
	defer sched.Wait()
	srv := NewServer(cfg, store, vault, mp, l0, nil, nil, sched, plugin.NewManager(tmpDir), nil)
	defer srv.Wait()
	handler := srv.Handler()

	// Create a source initially set to 60 minutes (3600s), last fetched now, next_fetch_at = +60m.
	src := &db.Source{
		Name:            "Interval Test Feed",
		Type:            db.SourceTypeWeb,
		URL:             feedSrv.URL + "/feed.xml",
		Enabled:         true,
		CurrentLevel:    "L0",
		PollIntervalSec: 3600,
		NextFetchAt:     time.Now().UTC().Add(50 * time.Minute),
		RecipeYAML:      fmt.Sprintf("id: poll-t\nversion: 1\nmatch:\n  url: %s/feed.xml\nfetch:\n  min_level: L0\nextract:\n  strategy: native_feed\n", feedSrv.URL),
	}
	if err := store.CreateSource(context.Background(), src, "initial"); err != nil {
		t.Fatalf("CreateSource: %v", err)
	}
	// Simulate an older fetch 10 minutes ago (with next_fetch_at 50 min in the future).
	// Calling RecordFetchResult sets last_fetch_at = now; then we shorten interval to 120s and also test overdue wakeup.
	schedCtx, schedCancel := context.WithCancel(context.Background())
	defer schedCancel()
	go sched.Start(schedCtx)
	time.Sleep(80 * time.Millisecond)
	if hits.Load() != 0 {
		t.Fatalf("source scheduled 50m in the future should not have been fetched yet, got %d hits", hits.Load())
	}

	// User edits refresh frequency down to 5 minutes (300s).
	// Since last_fetch_at is nil, next_fetch_at immediately becomes <= now and TriggerNow() wakes the scheduler!
	body, _ := json.Marshal(map[string]any{"poll_interval_sec": 300})
	req := httptest.NewRequest("PUT", "/api/v1/sources/"+src.ID, bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer poll-tok")
	req.Header.Set("Content-Type", "application/json")
	rr := httptest.NewRecorder()
	handler.ServeHTTP(rr, req)
	if rr.Code != http.StatusOK {
		t.Fatalf("PUT /api/v1/sources failed: %d %s", rr.Code, rr.Body.String())
	}

	// Wait up to 2s (well below the 10s SchedulerTick) for instant wakeup + fetch!
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) && hits.Load() == 0 {
		time.Sleep(25 * time.Millisecond)
	}
	if hits.Load() == 0 {
		t.Fatalf("expected immediate scheduler wakeup after shortening poll interval, but 0 fetches occurred within 2s")
	}

	// Wait briefly for RecordFetchResult to commit, then assert exact 300s interval & next_fetch_at ~ now+300s!
	time.Sleep(100 * time.Millisecond)
	after, _ := store.GetSource(context.Background(), src.ID)
	if after.PollIntervalSec != 300 {
		t.Fatalf("expected PollIntervalSec to remain 300 after auto-fetch, got %d", after.PollIntervalSec)
	}
	rem := time.Until(after.NextFetchAt).Seconds()
	if rem < 285 || rem > 305 {
		t.Fatalf("expected next_fetch_at ~ 300s from now, got %.1fs", rem)
	}

	// Now user changes interval from 5 min (300s) to 20 min (1200s): next_fetch_at must recalculate to last_fetch_at + 1200s!
	body2, _ := json.Marshal(map[string]any{"poll_interval_sec": 1200})
	req2 := httptest.NewRequest("PUT", "/api/v1/sources/"+src.ID, bytes.NewReader(body2))
	req2.Header.Set("Authorization", "Bearer poll-tok")
	req2.Header.Set("Content-Type", "application/json")
	rr2 := httptest.NewRecorder()
	handler.ServeHTTP(rr2, req2)
	if rr2.Code != http.StatusOK {
		t.Fatalf("second PUT failed: %d %s", rr2.Code, rr2.Body.String())
	}
	after2, _ := store.GetSource(context.Background(), src.ID)
	rem2 := time.Until(after2.NextFetchAt).Seconds()
	if after2.PollIntervalSec != 1200 || rem2 < 1185 || rem2 > 1205 {
		t.Fatalf("expected PollIntervalSec=1200 and next_fetch_at ~ 1200s, got sec=%d rem=%.1fs", after2.PollIntervalSec, rem2)
	}
}

func TestCredentialMergeAndPlatformHostMatching(t *testing.T) {
	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()

	tmpDir := t.TempDir()
	cfg := config.Load()
	cfg.AdminToken = "cred-tok"
	cfg.SecretKey = "test-cred-merge-secret-key-32bytes!"
	cfg.PanelHTTPSOnly = false
	cfg.SchedulerEnabled = false
	cfg.MediaCacheDir = tmpDir

	vault := crypto.NewVault(cfg.SecretKey)
	mp := media.NewProxy(vault, cfg.PublicURL, cfg.MediaCacheDir, 8)
	l0 := ingest.NewL0Fetcher()
	sched := scheduler.New(cfg, store, vault, l0, nil)
	defer sched.Wait()
	srv := NewServer(cfg, store, vault, mp, l0, nil, nil, sched, plugin.NewManager(tmpDir), nil)
	defer srv.Wait()
	handler := srv.Handler()

	doAuth := func(method, path string, body any) *httptest.ResponseRecorder {
		var rdr io.Reader
		if body != nil {
			b, _ := json.Marshal(body)
			rdr = bytes.NewReader(b)
		}
		req := httptest.NewRequest(method, path, rdr)
		req.Header.Set("Authorization", "Bearer cred-tok")
		req.Header.Set("Content-Type", "application/json")
		rr := httptest.NewRecorder()
		handler.ServeHTTP(rr, req)
		return rr
	}

	// 1. Save full X vault configuration with Bearer Token, Bridge URL & Proxy
	rr1 := doAuth("POST", "/api/v1/credentials", map[string]any{
		"domain":    "x.com",
		"label":     "Panel X Config",
		"cookies":   "auth_token=old; ct0=oldct0",
		"headers":   map[string]string{"X-Bearer-Token": "AAAA-real", "X-Bridge-URL": "https://nitter.myvps.example"},
		"proxy_url": "socks5://100.64.0.2:1080",
	})
	if rr1.Code != http.StatusOK {
		t.Fatalf("initial credential save failed: %d %s", rr1.Code, rr1.Body.String())
	}

	// 2. Companion extension syncs fresh cookies with merge_existing=true -> MUST preserve X headers & proxy!
	rr2 := doAuth("POST", "/api/v1/credentials", map[string]any{
		"domain":         "x.com",
		"label":          "Edge Relay · X",
		"cookies":        "auth_token=fresh; ct0=freshct0",
		"headers":        map[string]string{},
		"merge_existing": true,
	})
	if rr2.Code != http.StatusOK {
		t.Fatalf("merge credential save failed: %d %s", rr2.Code, rr2.Body.String())
	}
	resolved := sched.ResolveCredentials(context.Background(), "https://x.com/op7418")
	if resolved == nil {
		t.Fatalf("expected merged x.com credential")
	}
	if resolved.Cookies != "auth_token=fresh; ct0=freshct0" {
		t.Fatalf("expected fresh cookies, got %q", resolved.Cookies)
	}
	if resolved.Headers["X-Bearer-Token"] != "AAAA-real" || resolved.Headers["X-Bridge-URL"] != "https://nitter.myvps.example" {
		t.Fatalf("expected existing X headers preserved, got %#v", resolved.Headers)
	}
	if resolved.ProxyURL != "socks5://100.64.0.2:1080" {
		t.Fatalf("expected existing proxy_url preserved, got %q", resolved.ProxyURL)
	}

	// 3. Exact host matching in /api/v1/social/status: linux.com & box.com MUST NOT be counted as x.com!
	_ = store.CreateSource(context.Background(), &db.Source{
		Name: "Linux News", URL: "https://linux.com/rss", Enabled: true,
	}, "initial")
	_ = store.CreateSource(context.Background(), &db.Source{
		Name: "Box Engineering", URL: "https://blog.box.com/feed", Enabled: true,
	}, "initial")
	_ = store.CreateSource(context.Background(), &db.Source{
		Name: "Real X User", URL: "https://x.com/openai", Enabled: true,
	}, "initial")

	stRR := doAuth("GET", "/api/v1/social/status", nil)
	if stRR.Code != http.StatusOK {
		t.Fatalf("social status failed: %d", stRR.Code)
	}
	var stBody struct {
		Platforms []struct {
			ID          string `json:"id"`
			SourceCount int    `json:"source_count"`
		} `json:"platforms"`
	}
	_ = json.Unmarshal(stRR.Body.Bytes(), &stBody)
	for _, p := range stBody.Platforms {
		if p.ID == "x" && p.SourceCount != 1 {
			t.Fatalf("expected x source_count=1 (linux.com/box.com must not match x.com), got %d", p.SourceCount)
		}
	}
}
