package scheduler

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/config"
	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/ingest"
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
