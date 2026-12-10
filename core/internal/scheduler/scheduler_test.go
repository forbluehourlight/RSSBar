package scheduler

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/config"
	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/ingest"
	"github.com/forbluehourlight/RSSBar/core/internal/notify"
	"github.com/forbluehourlight/RSSBar/core/internal/workerclient"
)

func TestHealableErrorClassification(t *testing.T) {
	nonHealable := []string{
		"upstream blocked/error HTTP 502 (error)",
		"upstream blocked/error HTTP 503 (waf_503:just a moment...)",
		"L0 feed HTTP 429",
		"worker call /v1/fetch: context deadline exceeded",
		"connection refused",
	}
	for _, r := range nonHealable {
		if isHealableLayoutFailure(r) {
			t.Errorf("transient/WAF error %q must NOT trigger AI self-heal", r)
		}
	}
	healable := []string{
		"extracted 0 items (< min_items=1), possible layout change",
		"extracted 1 items (< min_items=3), possible layout change",
	}
	for _, r := range healable {
		if !isHealableLayoutFailure(r) {
			t.Errorf("layout error %q SHOULD trigger AI self-heal", r)
		}
	}
}

func TestNoHealOnTransient502AndNonBlockingFullText(t *testing.T) {
	var healCalls atomic.Int32
	var fullTextCalls atomic.Int32

	mockWorker := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/v1/fetch":
			_, _ = w.Write([]byte(`{"status":"error","level_used":"L1","error":"upstream blocked/error HTTP 502 (error)"}`))
		case "/v1/heal":
			healCalls.Add(1)
			_, _ = w.Write([]byte(`{"healed":true}`))
		case "/v1/fulltext":
			fullTextCalls.Add(1)
			var req workerclient.FullTextRequest
			_ = json.NewDecoder(r.Body).Decode(&req)
			if req.URL == "https://news.example/slow" {
				// Simulate a hanging detail page that exceeds per-article 7s timeout? Use short sleep in test via ctx check
				select {
				case <-time.After(8 * time.Second):
				case <-r.Context().Done():
					return
				}
			}
			_ = json.NewEncoder(w).Encode(workerclient.FullTextResponse{
				URL:         req.URL,
				ContentHTML: "<p>Full hydrated body</p>",
				ContentText: "Full hydrated body",
			})
		}
	}))
	defer mockWorker.Close()

	// Feed server with 2 items: one slow detail URL, one fast detail URL
	rssSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/rss+xml")
		_, _ = w.Write([]byte(`<?xml version="1.0"?><rss version="2.0"><channel><title>FT Test</title>
			<item><title>Slow Article</title><link>https://news.example/slow</link><description>Summary slow</description></item>
			<item><title>Fast Article</title><link>https://news.example/fast</link><description>Summary fast</description></item>
		</channel></rss>`))
	}))
	defer rssSrv.Close()

	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()

	cfg := config.Load()
	cfg.DomainMinInterval = 0
	vault := crypto.NewVault("sched-test")
	l0 := ingest.NewL0Fetcher()
	wc := workerclient.New(mockWorker.URL, "", 20*time.Second)
	sched := New(cfg, store, vault, l0, wc)

	// 1. Verify transient 502 does NOT trigger AI heal even with fail_threshold_to_heal: 1
	src502 := &db.Source{
		Name:         "Outage Site",
		Type:         db.SourceTypeWeb,
		URL:          "https://outage.example.com",
		Enabled:      true,
		CurrentLevel: "L1",
		AutoHeal:     true,
		RecipeYAML:   "id: outage\nversion: 1\nmatch:\n  url: https://outage.example.com\nfetch:\n  min_level: L1\nextract:\n  strategy: adaptive_dom\n  item_selector: article\nhealth:\n  min_items: 1\n  auto_heal: true\n  fail_threshold_to_heal: 1\n",
	}
	_ = store.CreateSource(context.Background(), src502, "initial")
	out502 := sched.FetchSource(context.Background(), src502)
	if out502.Status != "error" || out502.Healed || healCalls.Load() != 0 {
		t.Fatalf("transient 502 must not trigger AI heal: out=%+v healCalls=%d", out502, healCalls.Load())
	}

	// 2. Verify full-text hydration hydrates ONLY new items and never blocks saving when one detail page hangs!
	srcFT := &db.Source{
		Name:         "FullText Resilience",
		Type:         db.SourceTypeWeb,
		URL:          rssSrv.URL,
		Enabled:      true,
		CurrentLevel: "L0",
		FullText:     true,
		RecipeYAML:   "id: ft\nversion: 1\nmatch:\n  url: " + rssSrv.URL + "\nfetch:\n  min_level: L0\nextract:\n  strategy: native_feed\n",
	}
	_ = store.CreateSource(context.Background(), srcFT, "initial")
	out1 := sched.FetchSource(context.Background(), srcFT)
	if out1.Status != "ok" || out1.ItemsNew != 2 {
		t.Fatalf("expected 2 saved items despite one slow detail page, got %+v", out1)
	}
	items, _ := store.ListItemsBySource(context.Background(), srcFT.ID, 10)
	hydratedFast := false
	for _, it := range items {
		if it.Title == "Fast Article" && it.ContentHTML == "<p>Full hydrated body</p>" {
			hydratedFast = true
		}
	}
	if !hydratedFast {
		t.Fatalf("expected Fast Article to be full-text hydrated even though Slow Article timed out")
	}

	// Second poll MUST make ZERO /v1/fulltext calls since both items already exist in SQLite!
	beforeCalls := fullTextCalls.Load()
	out2 := sched.FetchSource(context.Background(), srcFT)
	if out2.Status != "ok" || out2.ItemsNew != 0 {
		t.Fatalf("expected 0 new items on second poll, got %+v", out2)
	}
	if fullTextCalls.Load() != beforeCalls {
		t.Fatalf("expected ZERO extra /v1/fulltext calls on already-archived items, got %d new calls", fullTextCalls.Load()-beforeCalls)
	}
}

func TestSocialAuthExpiredHITLAlertAndAutoRevive(t *testing.T) {
	var alertHits atomic.Int32
	webhookSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		alertHits.Add(1)
		w.WriteHeader(http.StatusOK)
	}))
	defer webhookSrv.Close()

	mockWorker := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"status":"auth_expired","level_used":"L1","auth_expired":true,"error":"SESSION_EXPIRED: ret=200003"}`))
	}))
	defer mockWorker.Close()

	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()

	cfg := config.Load()
	cfg.DomainMinInterval = 0
	vault := crypto.NewVault("hitl-secret")
	sched := New(cfg, store, vault, ingest.NewL0Fetcher(), workerclient.New(mockWorker.URL, "", 10*time.Second))
	sched.SetAlerter(notify.NewAlerter(webhookSrv.URL))

	src := &db.Source{
		Name:         "架构前沿公众号",
		Type:         db.SourceTypeWeb,
		URL:          "wechat://MzI3ODk0MTIzNA==",
		Enabled:      true,
		CurrentLevel: "L1",
		RecipeYAML:   "id: wx-test\nversion: 1\nmatch:\n  url: wechat://MzI3ODk0MTIzNA==\nfetch:\n  min_level: L1\nextract:\n  strategy: social_adapter\n  source: wechat_mp:account:MzI3ODk0MTIzNA==\n",
	}
	if err := store.CreateSource(context.Background(), src, "initial"); err != nil {
		t.Fatalf("CreateSource: %v", err)
	}

	out := sched.FetchSource(context.Background(), src)
	if out.Status != "auth_expired" {
		t.Fatalf("expected auth_expired outcome, got %+v", out)
	}

	// Wait briefly for async webhook dispatch
	time.Sleep(100 * time.Millisecond)
	if alertHits.Load() != 1 {
		t.Fatalf("expected 1 HITL webhook alert, got %d", alertHits.Load())
	}

	// Verify paused auth_expired source is EXCLUDED from due polling queue
	due, _ := store.ListDueSources(context.Background(), time.Now().UTC().Add(48*time.Hour), 10)
	if len(due) != 0 {
		t.Fatalf("auth_expired source must be excluded from ListDueSources, got %d", len(due))
	}

	// Simulate user syncing fresh mp.weixin.qq.com cookies -> auto-revives source!
	revived, err := store.ResetAuthExpiredByDomain(context.Background(), "mp.weixin.qq.com")
	if err != nil || len(revived) != 1 {
		t.Fatalf("expected 1 auto-revived WeChat source, got %d (err=%v)", len(revived), err)
	}
	dueAfter, _ := store.ListDueSources(context.Background(), time.Now().UTC().Add(time.Minute), 10)
	if len(dueAfter) != 1 {
		t.Fatalf("expected revived source back in due queue, got %d", len(dueAfter))
	}
}

func TestDomainInterleaveAndContinuousBacklogDrain(t *testing.T) {
	// 1. Verify interleaveByDomain spreads same-host sources round-robin
	mixed := []db.Source{
		{ID: "a1", URL: "https://alpha.example/1"},
		{ID: "a2", URL: "https://alpha.example/2"},
		{ID: "a3", URL: "https://alpha.example/3"},
		{ID: "b1", URL: "https://beta.example/1"},
		{ID: "c1", URL: "https://gamma.example/1"},
	}
	ordered := interleaveByDomain(mixed)
	if len(ordered) != 5 || ordered[0].ID != "a1" || ordered[1].ID != "b1" || ordered[2].ID != "c1" {
		t.Fatalf("unexpected interleaved order: %+v", ordered)
	}

	// 2. Verify continuous drain clears 24 due L0 feeds well within 2s even with a 30s tick!
	feedSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/rss+xml; charset=utf-8")
		_, _ = w.Write([]byte(`<?xml version="1.0"?><rss version="2.0"><channel><title>Fast</title><item><title>Hello</title><link>https://fast.test/1</link></item></channel></rss>`))
	}))
	defer feedSrv.Close()

	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()

	for i := 0; i < 24; i++ {
		u := fmt.Sprintf("%s/feed-%d.xml", feedSrv.URL, i)
		src := &db.Source{
			Name:         fmt.Sprintf("Feed %d", i),
			Type:         db.SourceTypeWeb,
			URL:          u,
			Enabled:      true,
			CurrentLevel: "L0",
			RecipeYAML:   fmt.Sprintf("id: f-%d\nversion: 1\nmatch:\n  url: %s\nfetch:\n  min_level: L0\nextract:\n  strategy: native_feed\n", i, u),
		}
		if err := store.CreateSource(context.Background(), src, "initial"); err != nil {
			t.Fatalf("CreateSource %d: %v", i, err)
		}
	}

	cfg := config.Load()
	cfg.SchedulerTick = 30 * time.Second
	cfg.L0Concurrency = 8
	cfg.MaxConcurrentFetch = 4
	cfg.DomainMinInterval = 0
	sched := New(cfg, store, crypto.NewVault("drain-sec"), ingest.NewL0Fetcher(), nil)

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	go sched.Start(ctx)

	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		srcs, _ := store.ListSources(context.Background())
		done := 0
		for _, s := range srcs {
			if s.LastStatus == "ok" && s.ItemCount == 1 {
				done++
			}
		}
		if done == 24 {
			return
		}
		time.Sleep(25 * time.Millisecond)
	}
	t.Fatalf("continuous drain did not finish all 24 due L0 sources within 3s")
}
