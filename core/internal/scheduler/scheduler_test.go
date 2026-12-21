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
	"github.com/forbluehourlight/RSSBar/core/internal/recipe"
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
	cfg.AllowPrivateNetwork = true
	vault := crypto.NewVault("sched-test")
	l0 := ingest.NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	wc := workerclient.New(mockWorker.URL, "", 20*time.Second)
	sched := New(cfg, store, vault, l0, wc)
	defer sched.Wait()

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
	cfg.AllowPrivateNetwork = true
	l0 := ingest.NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	sched := New(cfg, store, crypto.NewVault("drain-sec"), l0, nil)
	defer sched.Wait()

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

func TestStrictUserPollIntervalPreservationAndErrorRecovery(t *testing.T) {
	var mode atomic.Int32 // 0 = ok (new item), 1 = ok (no new items), 2 = 304 not_modified, 3 = 503 error
	feedSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch mode.Load() {
		case 2:
			w.WriteHeader(http.StatusNotModified)
			return
		case 3:
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		default:
			w.Header().Set("ETag", `"v1"`)
			w.Header().Set("Content-Type", "application/rss+xml; charset=utf-8")
			_, _ = w.Write([]byte(`<?xml version="1.0"?><rss version="2.0"><channel><title>Clockwork Feed</title><item><title>Stable Story</title><link>https://clockwork.test/1</link><guid>g-1</guid></item></channel></rss>`))
		}
	}))
	defer feedSrv.Close()

	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()

	cfg := config.Load()
	cfg.DomainMinInterval = 0
	cfg.AllowPrivateNetwork = true
	l0 := ingest.NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	sched := New(cfg, store, crypto.NewVault("interval-sec"), l0, nil)
	defer sched.Wait()

	// 1. User configures 2 minutes (120s) — must NEVER be clamped to 5 min or drifted by 1.25x/jitter!
	src2m := &db.Source{
		Name:            "Breaking 2m Feed",
		Type:            db.SourceTypeWeb,
		URL:             feedSrv.URL + "/2m.xml",
		Enabled:         true,
		CurrentLevel:    "L0",
		PollIntervalSec: 120,
		RecipeYAML:      fmt.Sprintf("id: b2m\nversion: 1\nmatch:\n  url: %s/2m.xml\nfetch:\n  min_level: L0\nextract:\n  strategy: native_feed\n", feedSrv.URL),
	}
	if err := store.CreateSource(context.Background(), src2m, "initial"); err != nil {
		t.Fatalf("CreateSource 2m: %v", err)
	}

	for step, m := range []int32{0, 1, 2} {
		mode.Store(m)
		freshBefore, _ := store.GetSource(context.Background(), src2m.ID)
		before := time.Now().UTC()
		out := sched.FetchSource(context.Background(), freshBefore)
		if out.NextPollSec != 120 {
			t.Fatalf("step %d (mode=%d): expected exact NextPollSec=120, got %d", step, m, out.NextPollSec)
		}
		freshAfter, _ := store.GetSource(context.Background(), src2m.ID)
		if freshAfter.PollIntervalSec != 120 {
			t.Fatalf("step %d (mode=%d): user PollIntervalSec was mutated! want 120, got %d", step, m, freshAfter.PollIntervalSec)
		}
		delta := freshAfter.NextFetchAt.Sub(before).Seconds()
		if delta < 115 || delta > 126 {
			t.Fatalf("step %d (mode=%d): NextFetchAt drifted out of ~120s window: delta=%.1fs", step, m, delta)
		}
	}

	// 2. Repeated transient errors must NOT overwrite PollIntervalSec, and recovery must immediately restore 120s!
	mode.Store(3)
	s1, _ := store.GetSource(context.Background(), src2m.ID)
	errOut1 := sched.FetchSource(context.Background(), s1)
	if errOut1.Status != "error" || errOut1.NextPollSec != 120 {
		t.Fatalf("first transient error should retry at exact 120s, got %+v", errOut1)
	}
	s2, _ := store.GetSource(context.Background(), src2m.ID)
	if s2.PollIntervalSec != 120 || s2.ConsecutiveErrors != 1 {
		t.Fatalf("after 1st error PollIntervalSec must stay 120 (got %d, consec=%d)", s2.PollIntervalSec, s2.ConsecutiveErrors)
	}
	errOut2 := sched.FetchSource(context.Background(), s2)
	if errOut2.Status != "error" || errOut2.NextPollSec != 240 {
		t.Fatalf("second consecutive error should apply gentle 2x temporary delay (240s), got %+v", errOut2)
	}
	s3, _ := store.GetSource(context.Background(), src2m.ID)
	if s3.PollIntervalSec != 120 {
		t.Fatalf("after 2nd error user PollIntervalSec must STILL stay 120, got %d", s3.PollIntervalSec)
	}
	mode.Store(0)
	okAgain := sched.FetchSource(context.Background(), s3)
	if okAgain.Status != "ok" || okAgain.NextPollSec != 120 {
		t.Fatalf("after recovery NextPollSec must immediately return to 120s, got %+v", okAgain)
	}

	// 3. Long user interval (12h = 43200s) must NOT be clamped down to 6h (21600s)!
	src12h := &db.Source{
		Name:            "Daily 12h Feed",
		Type:            db.SourceTypeWeb,
		URL:             feedSrv.URL + "/12h.xml",
		Enabled:         true,
		CurrentLevel:    "L0",
		PollIntervalSec: 43200,
		RecipeYAML:      fmt.Sprintf("id: d12h\nversion: 1\nmatch:\n  url: %s/12h.xml\nfetch:\n  min_level: L0\nextract:\n  strategy: native_feed\n", feedSrv.URL),
	}
	_ = store.CreateSource(context.Background(), src12h, "initial")
	out12h := sched.FetchSource(context.Background(), src12h)
	fresh12h, _ := store.GetSource(context.Background(), src12h.ID)
	if out12h.NextPollSec != 43200 || fresh12h.PollIntervalSec != 43200 {
		t.Fatalf("12h user interval must be honored exactly (43200s), got out=%d stored=%d", out12h.NextPollSec, fresh12h.PollIntervalSec)
	}
}

func TestTransientL0ErrorDoesNotPermanentlyLockToL1(t *testing.T) {
	var failL0 atomic.Bool
	failL0.Store(true)
	feedSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if failL0.Load() {
			w.Header().Set("Retry-After", "60")
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", "application/rss+xml")
		_, _ = w.Write([]byte(`<?xml version="1.0"?><rss version="2.0"><channel><title>Fast</title><item><title>Back on L0</title><link>https://l0.test/2</link><guid>g-2</guid></item></channel></rss>`))
	}))
	defer feedSrv.Close()

	mockWorker := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"status":"ok","level_used":"L1","items":[{"guid":"g-1","title":"Fallback item","canonical_url":"https://l0.test/1"}]}`))
	}))
	defer mockWorker.Close()

	store, err := db.Open(":memory:")
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	defer store.Close()

	cfg := config.Load()
	cfg.DomainMinInterval = 0
	cfg.AllowPrivateNetwork = true
	l0 := ingest.NewL0Fetcher()
	l0.SetAllowPrivateNet(true)
	sched := New(cfg, store, crypto.NewVault("l0-sticky-sec"), l0, workerclient.New(mockWorker.URL, "", 10*time.Second))
	defer sched.Wait()

	src := &db.Source{
		Name:         "L0 Transient Feed",
		Type:         db.SourceTypeWeb,
		URL:          feedSrv.URL + "/rss.xml",
		Enabled:      true,
		CurrentLevel: "L0",
		RecipeYAML:   fmt.Sprintf("id: l0t\nversion: 1\nmatch:\n  url: %s/rss.xml\nfetch:\n  min_level: L0\nextract:\n  strategy: native_feed\n", feedSrv.URL),
	}
	_ = store.CreateSource(context.Background(), src, "initial")

	// 1st poll: L0 hits transient 503, Worker L1 succeeds, but persisted CurrentLevel MUST stay "L0"!
	out1 := sched.FetchSource(context.Background(), src)
	if out1.Status != "ok" {
		t.Fatalf("expected fallback ok, got %+v", out1)
	}
	after1, _ := store.GetSource(context.Background(), src.ID)
	if after1.CurrentLevel != "L0" {
		t.Fatalf("transient L0 503 must NOT permanently lock source to L1, got %q", after1.CurrentLevel)
	}

	// 2nd poll: L0 recovers and runs directly in pure Go L0!
	failL0.Store(false)
	out2 := sched.FetchSource(context.Background(), after1)
	if out2.Status != "ok" || out2.Level != "L0" {
		t.Fatalf("expected recovery directly on L0, got %+v", out2)
	}
}

func TestGenericHealGuardsAndCooldown(t *testing.T) {
	social := &recipe.Recipe{Extract: recipe.ExtractSpec{Strategy: "social_adapter"}}
	native := &recipe.Recipe{Extract: recipe.ExtractSpec{Strategy: "native_feed"}}
	css := &recipe.Recipe{Extract: recipe.ExtractSpec{Strategy: "css"}}
	if IsHealableRecipe("https://x.com/elonmusk", social) {
		t.Fatal("social_adapter recipes must never be replaced by generic self-heal")
	}
	if IsHealableRecipe("https://example.com/feed.xml", native) {
		t.Fatal("native_feed recipes must never be replaced by generic self-heal")
	}
	if IsHealableRecipe("wechat://biz/abc", css) || IsHealableRecipe("x://search/golang", nil) {
		t.Fatal("pseudo-URL sources must never be healed")
	}
	if !IsHealableRecipe("https://example.com/news", css) {
		t.Fatal("ordinary DOM recipes should remain healable")
	}
	// Platform URLs whose recipe is already generic (or unparseable) must not be healed again either.
	for _, u := range []string{"https://x.com/Khazix0918", "https://twitter.com/jack", "https://t.me/s/durov",
		"https://www.xiaohongshu.com/user/profile/1", "https://www.zhihu.com/people/x", "https://mp.weixin.qq.com/s/abc"} {
		if IsHealableRecipe(u, css) || IsHealableRecipe(u, nil) {
			t.Fatalf("%s is served by a social adapter and must never be DOM-healed", u)
		}
	}

	s := &Scheduler{}
	if !s.claimHealAttempt("src-1") {
		t.Fatal("first heal attempt should be allowed")
	}
	if s.claimHealAttempt("src-1") {
		t.Fatal("second heal attempt within the cooldown must be rejected")
	}
	if !s.claimHealAttempt("src-2") {
		t.Fatal("cooldown must be per source")
	}
}

func TestPseudoURLDomainMapping(t *testing.T) {
	cases := map[string]string{
		"x://user/golang":     "x.com",
		"wechat://biz/abc":    "mp.weixin.qq.com",
		"tg://channel/durov":  "t.me",
		"https://Example.com": "example.com",
	}
	for in, want := range cases {
		if got := rateLimitKey(in); got != want {
			t.Fatalf("rateLimitKey(%q) = %q, want %q", in, got, want)
		}
	}
}
