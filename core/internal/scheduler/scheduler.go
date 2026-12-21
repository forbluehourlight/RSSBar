package scheduler

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/url"
	"runtime/debug"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/config"
	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/ingest"
	"github.com/forbluehourlight/RSSBar/core/internal/media"
	"github.com/forbluehourlight/RSSBar/core/internal/notify"
	"github.com/forbluehourlight/RSSBar/core/internal/recipe"
	"github.com/forbluehourlight/RSSBar/core/internal/translate"
	"github.com/forbluehourlight/RSSBar/core/internal/workerclient"
)

// FetchOutcome describes the result of fetching a single source (for API callers & logs).
type FetchOutcome struct {
	SourceID    string `json:"source_id"`
	Level       string `json:"level"`
	Status      string `json:"status"` // ok | not_modified | healed | error | skipped
	ItemsFound  int    `json:"items_found"`
	ItemsNew    int    `json:"items_new"`
	LatencyMs   int64  `json:"latency_ms"`
	Healed      bool   `json:"healed,omitempty"`
	Error       string `json:"error,omitempty"`
	NextPollSec int    `json:"next_poll_sec"`
}

type cachedRecipe struct {
	version int
	parsed  *recipe.Recipe
}

// Scheduler orchestrates asynchronous polling, per-domain rate limiting,
// two-tier L0/Worker concurrency, domain-interleaved continuous drain,
// L0-to-L3 escalation, adaptive backoff, batch full-text hydration of NEW items only, and self-healing.
type Scheduler struct {
	cfg         config.Config
	store       *db.Store
	vault       *crypto.Vault
	l0          *ingest.L0Fetcher
	worker      *workerclient.Client
	mediaProxy  *media.Proxy
	translator  *translate.Service
	alerter     *notify.Alerter
	l0Sem       chan struct{}
	sem         chan struct{}
	trSem       chan struct{}
	drainCh     chan struct{}
	hasBacklog  atomic.Bool
	domainMu    sync.Mutex
	domainHit   map[string]time.Time
	domainBusy  map[string]int // domain -> in-flight worker fetches (guarded by domainMu)
	inflight    sync.Map       // sourceID -> bool
	recipeCache sync.Map       // sourceID -> cachedRecipe
	l0ProbeAt   sync.Map       // sourceID -> time.Time (periodic L1 -> L0 decay probe)
	healAt      sync.Map       // sourceID -> time.Time (last automatic heal attempt, cooldown guard)
	bgCtx       context.Context
	bgCancel    context.CancelFunc
	bgWG        sync.WaitGroup
}

func New(cfg config.Config, store *db.Store, vault *crypto.Vault, l0 *ingest.L0Fetcher, worker *workerclient.Client) *Scheduler {
	conc := cfg.MaxConcurrentFetch
	if conc <= 0 {
		conc = 6
	}
	l0Conc := cfg.L0Concurrency
	if l0Conc <= 0 {
		l0Conc = 16
	}
	trSvc := translate.New(store, vault)
	trSvc.SetAllowPrivateNet(cfg.AllowPrivateNetwork)
	bgCtx, bgCancel := context.WithCancel(context.Background())
	return &Scheduler{
		cfg:        cfg,
		store:      store,
		vault:      vault,
		l0:         l0,
		worker:     worker,
		translator: trSvc,
		alerter:    notify.NewAlerter(cfg.AlertWebhookURL),
		l0Sem:      make(chan struct{}, l0Conc),
		sem:        make(chan struct{}, conc),
		trSem:      make(chan struct{}, 3),
		drainCh:    make(chan struct{}, 1),
		domainHit:  make(map[string]time.Time),
		domainBusy: make(map[string]int),
		bgCtx:      bgCtx,
		bgCancel:   bgCancel,
	}
}

// Wait stops background translation/alert goroutines and waits for all in-flight scheduler workers to exit cleanly.
func (s *Scheduler) Wait() {
	if s == nil {
		return
	}
	s.bgCancel()
	s.bgWG.Wait()
}

// InvalidateRecipe clears cached YAML recipes & L0 probe timestamps when a source is edited or deleted.
func (s *Scheduler) InvalidateRecipe(sourceID string) {
	if s == nil || sourceID == "" {
		return
	}
	s.recipeCache.Delete(sourceID)
	s.l0ProbeAt.Delete(sourceID)
	s.healAt.Delete(sourceID)
}

// recoverPanic keeps one misbehaving fetch/translation goroutine from crashing the whole control plane.
func recoverPanic(scope string) {
	if r := recover(); r != nil {
		log.Printf("[scheduler][PANIC] %s: %v\n%s", scope, r, debug.Stack())
	}
}

// shortID safely abbreviates source IDs for log lines (IDs may be shorter than 8 chars).
func shortID(id string) string {
	if len(id) > 8 {
		return id[:8]
	}
	return id
}

// fetchBudget bounds one fetch (or one heal) phase. The domain rate-limit wait happens BEFORE
// this budget starts so queued same-domain sources never burn their worker deadline while waiting.
func (s *Scheduler) fetchBudget() time.Duration {
	wt := s.cfg.WorkerTimeout
	if wt <= 0 {
		wt = 45 * time.Second
	}
	return wt + 15*time.Second
}

// persistCtx detaches DB writes from an expired/cancelled fetch deadline so a timed-out fetch is still
// recorded (consecutive_errors++, next_fetch_at pushed forward) instead of being silently dropped and
// re-polled on every scheduler tick.
func persistCtx(parent context.Context) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.WithoutCancel(parent), 15*time.Second)
}

// domainSlotCap limits how many worker slots a single domain may occupy at once so a burst of
// same-platform subscriptions (e.g. dozens of X/Telegram feeds) cannot starve every other site.
func (s *Scheduler) domainSlotCap() int {
	return max(1, cap(s.sem)/2)
}

func (s *Scheduler) tryAcquireDomainSlot(dom string) bool {
	if dom == "" {
		return true
	}
	s.domainMu.Lock()
	defer s.domainMu.Unlock()
	if s.domainBusy[dom] >= s.domainSlotCap() {
		return false
	}
	s.domainBusy[dom]++
	return true
}

func (s *Scheduler) releaseDomainSlot(dom string) {
	if dom == "" {
		return
	}
	s.domainMu.Lock()
	defer s.domainMu.Unlock()
	if n := s.domainBusy[dom] - 1; n > 0 {
		s.domainBusy[dom] = n
	} else {
		delete(s.domainBusy, dom)
	}
}

// EnqueueTranslate schedules asynchronous item translation on a dedicated bounded concurrency pool
// so fetch slots are never stalled for 25s while waiting on external LLM/MT APIs.
func (s *Scheduler) EnqueueTranslate(sourceID string, maxItems int) {
	if s == nil || s.translator == nil || sourceID == "" {
		return
	}
	if maxItems <= 0 {
		maxItems = 8
	}
	s.bgWG.Add(1)
	go func() {
		defer s.bgWG.Done()
		defer recoverPanic("translate " + shortID(sourceID))
		select {
		case s.trSem <- struct{}{}:
			defer func() { <-s.trSem }()
		case <-s.bgCtx.Done():
			return
		}
		s.translator.TranslateNewItemsForSource(s.bgCtx, sourceID, maxItems)
	}()
}

// SetAlerter injects a custom HITL webhook alerter (useful for testing or runtime reconfiguration).
func (s *Scheduler) SetAlerter(a *notify.Alerter) {
	s.alerter = a
}

// SetMediaProxy attaches the media proxy so scheduler fetches automatically verify and skip
// broken, unreachable, blank, or placeholder images before persisting items.
func (s *Scheduler) SetMediaProxy(p *media.Proxy) {
	if s == nil {
		return
	}
	s.mediaProxy = p
}

// Start runs the background polling loop until ctx is cancelled.
func (s *Scheduler) Start(ctx context.Context) {
	tick := s.cfg.SchedulerTick
	if tick <= 0 {
		tick = 10 * time.Second
	}
	if tick < time.Second {
		tick = time.Second
	}
	ticker := time.NewTicker(tick)
	defer ticker.Stop()

	log.Printf("[scheduler] started (tick=%s, l0_concurrency=%d, worker_concurrency=%d, domain_interval=%s)",
		tick, cap(s.l0Sem), cap(s.sem), s.cfg.DomainMinInterval)

	s.runDueOnce(ctx)

	for {
		select {
		case <-ctx.Done():
			log.Printf("[scheduler] stopping")
			return
		case <-ticker.C:
			s.runDueOnce(ctx)
		case <-s.drainCh:
			s.runDueOnce(ctx)
		}
	}
}

// TriggerNow wakes up the scheduler immediately (e.g. after a user shortens a source's poll interval or re-enables it).
func (s *Scheduler) TriggerNow() {
	if s == nil {
		return
	}
	select {
	case s.drainCh <- struct{}{}:
	default:
	}
}

func (s *Scheduler) signalDrainIfBacklog() {
	if s.hasBacklog.CompareAndSwap(true, false) {
		select {
		case s.drainCh <- struct{}{}:
		default:
		}
	}
}

// interleaveByDomain reorders due sources round-robin across hosts so concurrent slots
// crawl distinct domains in parallel instead of colliding on the same domain rate limiter.
func interleaveByDomain(sources []db.Source) []db.Source {
	if len(sources) <= 2 {
		return sources
	}
	order := make([]string, 0, len(sources))
	buckets := make(map[string][]db.Source, len(sources))
	for _, src := range sources {
		dom := extractDomainForAuth(src.URL)
		if _, exists := buckets[dom]; !exists {
			order = append(order, dom)
		}
		buckets[dom] = append(buckets[dom], src)
	}
	out := make([]db.Source, 0, len(sources))
	for len(out) < len(sources) {
		progressed := false
		for _, dom := range order {
			b := buckets[dom]
			if len(b) > 0 {
				out = append(out, b[0])
				buckets[dom] = b[1:]
				progressed = true
			}
		}
		if !progressed {
			break
		}
	}
	return out
}

func isL0Candidate(src *db.Source) bool {
	return (src.CurrentLevel == "" || src.CurrentLevel == "L0") && src.EgressProfile == "direct"
}

func (s *Scheduler) runDueOnce(ctx context.Context) {
	s.pruneDomainHits()
	batchLimit := max(cap(s.l0Sem)+cap(s.sem), 32)
	if batchLimit > 64 {
		batchLimit = 64
	}
	due, err := s.store.ListDueSources(ctx, time.Now().UTC(), batchLimit)
	if err != nil {
		log.Printf("[scheduler] list due sources error: %v", err)
		return
	}
	if len(due) == 0 {
		return
	}
	due = interleaveByDomain(due)

	for _, src := range due {
		srcCopy := src
		if _, busy := s.inflight.Load(srcCopy.ID); busy {
			continue
		}
		targetSem := s.sem
		domKey := ""
		if isL0Candidate(&srcCopy) {
			targetSem = s.l0Sem
		} else {
			domKey = rateLimitKey(srcCopy.URL)
			if !s.tryAcquireDomainSlot(domKey) {
				// This domain already holds its fair share of worker slots; retry on the next drain/tick.
				s.hasBacklog.Store(true)
				continue
			}
		}
		select {
		case targetSem <- struct{}{}:
			s.bgWG.Add(1)
			go func(sem chan struct{}, dom string) {
				defer s.bgWG.Done()
				defer func() {
					<-sem
					s.releaseDomainSlot(dom)
					s.signalDrainIfBacklog()
				}()
				defer recoverPanic("fetch " + shortID(srcCopy.ID) + " " + srcCopy.Slug)
				// FetchSource applies its own per-phase deadlines (after the domain wait); the outer
				// bound only guarantees the slot is always released even if a phase misbehaves.
				runCtx, cancel := context.WithTimeout(ctx, 3*s.fetchBudget())
				defer cancel()
				out := s.FetchSource(runCtx, &srcCopy)
				log.Printf("[scheduler] source=%s slug=%s level=%s status=%s found=%d new=%d latency=%dms",
					shortID(srcCopy.ID), srcCopy.Slug, out.Level, out.Status, out.ItemsFound, out.ItemsNew, out.LatencyMs)
			}(targetSem, domKey)
		default:
			s.releaseDomainSlot(domKey)
			// Pool full while more due sources remain: mark backlog so freeing a slot triggers immediate drain.
			s.hasBacklog.Store(true)
		}
	}
	if len(due) >= batchLimit {
		s.hasBacklog.Store(true)
	}
}

func (s *Scheduler) getParsedRecipe(src *db.Source) *recipe.Recipe {
	if strings.TrimSpace(src.RecipeYAML) == "" {
		return nil
	}
	if val, ok := s.recipeCache.Load(src.ID); ok {
		cr := val.(cachedRecipe)
		if cr.version == src.RecipeVersion && cr.parsed != nil {
			return cr.parsed
		}
	}
	parsed, err := recipe.ParseYAML(src.RecipeYAML)
	if err != nil {
		return nil
	}
	s.recipeCache.Store(src.ID, cachedRecipe{version: src.RecipeVersion, parsed: parsed})
	return parsed
}

// FetchSource executes the full L0 -> Worker (L1/L2/L3) -> New-Item FullText -> AI Self-Heal pipeline
// with per-source concurrency protection so manual & scheduled runs never race.
//
// Deadlines are applied per phase (fetch, heal) AFTER the per-domain rate-limit wait, and every SQLite
// write uses a detached persistence context so a fetch that hits its deadline is still recorded.
func (s *Scheduler) FetchSource(ctx context.Context, src *db.Source) FetchOutcome {
	if src.Type != db.SourceTypeWeb {
		return FetchOutcome{
			SourceID: src.ID,
			Level:    src.CurrentLevel,
			Status:   "ok",
		}
	}

	if _, alreadyRunning := s.inflight.LoadOrStore(src.ID, true); alreadyRunning {
		return FetchOutcome{
			SourceID: src.ID,
			Level:    src.CurrentLevel,
			Status:   "skipped",
			Error:    "fetch already in progress for this source",
		}
	}
	defer s.inflight.Delete(src.ID)

	s.waitDomainLimit(ctx, src.URL)
	if ctx.Err() != nil {
		// Shutdown or caller gave up while queued behind the domain limiter: nothing was attempted.
		return FetchOutcome{SourceID: src.ID, Level: src.CurrentLevel, Status: "skipped", Error: ctx.Err().Error()}
	}
	start := time.Now()
	fetchCtx, cancelFetch := context.WithTimeout(ctx, s.fetchBudget())
	defer cancelFetch()

	rec := s.getParsedRecipe(src)

	creds := s.ResolveCredentials(fetchCtx, src.URL)
	proxyURL := s.ResolveProxyURL(src, creds)

	// Step 1: Try ultra-lightweight L0 in pure Go if strategy is native_feed or sitemap
	// and no proxy forces worker. Also periodically probe L0 every 3h for sources previously escalated to L1
	// so transient glitches never permanently lock a fast L0 feed onto Python Worker!
	l0Eligible := rec != nil && (rec.Extract.Strategy == "native_feed" || rec.Extract.Strategy == "sitemap") &&
		(rec.Fetch.MinLevel == "" || rec.Fetch.MinLevel == "L0") && proxyURL == ""
	tryL0 := false
	if l0Eligible {
		if src.CurrentLevel == "" || src.CurrentLevel == "L0" {
			tryL0 = true
		} else if src.CurrentLevel == "L1" {
			if lastProbe, ok := s.l0ProbeAt.Load(src.ID); !ok || time.Since(lastProbe.(time.Time)) >= 3*time.Hour {
				tryL0 = true
				s.l0ProbeAt.Store(src.ID, time.Now())
			}
		}
	}

	l0TransientErr := false
	l0RetryAfterSec := 0
	if tryL0 {
		headers := buildAuthHeaders(rec.Fetch.Headers, creds)
		var l0Res *ingest.L0Result
		var l0Err error
		if rec.Extract.Strategy == "native_feed" {
			l0Res, l0Err = s.l0.FetchNativeFeed(fetchCtx, rec.Match.URL, src.ETag, src.LastModified, headers)
		} else {
			l0Res, l0Err = s.l0.FetchSitemap(fetchCtx, rec.Match.URL, src.ETag, src.LastModified, headers, rec.Enrich.MaxItems)
		}

		if l0Err == nil && l0Res != nil {
			if l0Res.NotModified {
				lat := time.Since(start).Milliseconds()
				nextSec, nextAt := s.scheduleNextFetch(ctx, src, start, false)
				s.recordResult(ctx, src.ID, "L0", "not_modified", "", l0Res.ETag, l0Res.LastModified, 0, 0, lat, nextSec, nextAt)
				return FetchOutcome{
					SourceID: src.ID, Level: "L0", Status: "not_modified", LatencyMs: lat, NextPollSec: nextSec,
				}
			}

			fresh := s.prepareNewItems(ctx, src, l0Res.Items, creds, proxyURL)
			inserted, err := s.upsertItems(ctx, src.ID, fresh)
			if err == nil {
				if inserted > 0 && s.translator != nil {
					s.EnqueueTranslate(src.ID, min(inserted, 10))
				}
				lat := time.Since(start).Milliseconds()
				nextSec, nextAt := s.scheduleNextFetch(ctx, src, start, false)
				s.recordResult(ctx, src.ID, "L0", "ok", "", l0Res.ETag, l0Res.LastModified, len(l0Res.Items), inserted, lat, nextSec, nextAt)
				return FetchOutcome{
					SourceID: src.ID, Level: "L0", Status: "ok", ItemsFound: len(l0Res.Items), ItemsNew: inserted, LatencyMs: lat, NextPollSec: nextSec,
				}
			}
			log.Printf("[scheduler] L0 upsert failed for %s: %v", src.Slug, err)
		}
		if l0Res != nil && l0Res.RetryAfterSec > 0 {
			l0RetryAfterSec = l0Res.RetryAfterSec
		}
		l0TransientErr = isTransientL0Failure(l0Res, l0Err)
		log.Printf("[scheduler] L0 failed for %s (%v, transient=%v), escalating to Python worker L1+", src.Slug, l0Err, l0TransientErr)
	}

	// Step 2: Escalate to Python Worker (L1 TLS impersonation -> L2 Lightpanda -> L3 Stealth).
	if s.worker == nil {
		return s.recordErrorOutcomeWithRetryAfter(ctx, src, "L0", "worker unavailable and L0 failed", start, l0RetryAfterSec)
	}

	// Pass full_text=false to worker /v1/fetch so we filter NEW items against SQLite first
	// and only run /v1/fulltext on truly unseen articles!
	fetchResp, err := s.worker.Fetch(fetchCtx, workerclient.FetchRequest{
		URL:          src.URL,
		RecipeYAML:   src.RecipeYAML,
		ETag:         src.ETag,
		LastModified: src.LastModified,
		FullText:     false,
		Credentials:  creds,
		ProxyURL:     proxyURL,
	})
	lat := time.Since(start).Milliseconds()

	if err == nil && fetchResp != nil {
		if fetchResp.AuthExpired || fetchResp.Status == "auth_expired" {
			// Pause futile polling on expired BYOC sessions & fire HITL alert webhook!
			nextAt := time.Now().UTC().Add(24 * time.Hour)
			s.recordResult(ctx, src.ID, fetchResp.LevelUsed, "auth_expired", fetchResp.Error, "", "", 0, 0, lat, src.PollIntervalSec, nextAt)
			if s.alerter != nil {
				s.bgWG.Add(1)
				go func(sid, sname, sdom, serr string) {
					defer s.bgWG.Done()
					defer recoverPanic("auth-expired alert " + shortID(sid))
					aCtx, aCancel := context.WithTimeout(s.bgCtx, 10*time.Second)
					defer aCancel()
					s.alerter.NotifyAuthExpired(aCtx, sid, sname, sdom, serr)
				}(src.ID, src.Name, extractDomainForAuth(src.URL), fetchResp.Error)
			}
			return FetchOutcome{
				SourceID: src.ID, Level: fetchResp.LevelUsed, Status: "auth_expired", LatencyMs: lat, Error: fetchResp.Error,
			}
		}

		if fetchResp.Status == "not_modified" {
			persistedLevel := fetchResp.LevelUsed
			if l0TransientErr && (src.CurrentLevel == "" || src.CurrentLevel == "L0") {
				persistedLevel = "L0"
			}
			nextSec, nextAt := s.scheduleNextFetch(ctx, src, start, false)
			s.recordResult(ctx, src.ID, persistedLevel, "not_modified", "", fetchResp.ETag, fetchResp.LastModified, 0, 0, lat, nextSec, nextAt)
			return FetchOutcome{
				SourceID: src.ID, Level: fetchResp.LevelUsed, Status: "not_modified", LatencyMs: lat, NextPollSec: nextSec,
			}
		}

		minItems := 1
		if rec != nil && rec.Health.MinItems > 0 {
			minItems = rec.Health.MinItems
		}
		if fetchResp.Status == "ok" && len(fetchResp.Items) >= minItems {
			if fetchResp.AdaptiveRelocated && strings.TrimSpace(fetchResp.UpdatedRecipeYAML) != "" {
				pctx, pcancel := persistCtx(ctx)
				_, _ = s.store.UpdateSourceRecipe(pctx, src.ID, fetchResp.UpdatedRecipeYAML, fetchResp.LevelUsed, "adaptive_relocate")
				pcancel()
			}
			now := time.Now().UTC()
			dbItems := make([]db.Item, 0, len(fetchResp.Items))
			for idx, wi := range fetchResp.Items {
				it := wi.ToDBItem()
				if wi.PublishedAt == "" {
					// Preserve top-of-page article ordering when upstream omits timestamps.
					it.PublishedAt = now.Add(-time.Duration(idx) * time.Second)
				}
				dbItems = append(dbItems, it)
			}
			fresh := s.prepareNewItems(ctx, src, dbItems, creds, proxyURL)
			inserted, upErr := s.upsertItems(ctx, src.ID, fresh)
			if upErr == nil {
				if inserted > 0 && s.translator != nil {
					s.EnqueueTranslate(src.ID, min(inserted, 10))
				}
				// If L0 only failed transiently (5xx/429/timeout), keep current_level='L0' so next poll returns to fast Go L0!
				persistedLevel := fetchResp.LevelUsed
				if l0TransientErr && (src.CurrentLevel == "" || src.CurrentLevel == "L0") {
					persistedLevel = "L0"
				}
				lat = time.Since(start).Milliseconds()
				nextSec, nextAt := s.scheduleNextFetch(ctx, src, start, false)
				s.recordResult(ctx, src.ID, persistedLevel, "ok", "", fetchResp.ETag, fetchResp.LastModified, len(dbItems), inserted, lat, nextSec, nextAt)
				return FetchOutcome{
					SourceID: src.ID, Level: fetchResp.LevelUsed, Status: "ok", ItemsFound: len(dbItems), ItemsNew: inserted, LatencyMs: lat, NextPollSec: nextSec,
				}
			}
			err = upErr
		} else if fetchResp.Error != "" {
			err = fmt.Errorf("%s", fetchResp.Error)
		} else {
			err = fmt.Errorf("extracted %d items (< min_items=%d), possible layout change", len(fetchResp.Items), minItems)
		}
	}

	failReason := "unknown fetch error"
	if err != nil {
		failReason = err.Error()
	}

	// Step 3: Automatic AI Self-Healing trigger — ONLY for genuine HTML/DOM layout anomalies,
	// NEVER for explicit native_feed RSS imports, dedicated social adapters (a generic DOM recipe would
	// silently replace the platform adapter), transient 5xx/429/network timeouts or WAF challenges.
	healThreshold := 2
	if rec != nil && rec.Health.FailThresholdToHeal > 0 {
		healThreshold = rec.Health.FailThresholdToHeal
	}
	if src.AutoHeal && IsHealableRecipe(src.URL, rec) && src.ConsecutiveErrors+1 >= healThreshold &&
		isHealableLayoutFailure(failReason) && s.claimHealAttempt(src.ID) {
		log.Printf("[scheduler] triggering AI auto-heal for source=%s (errors=%d, reason=%s)", src.Slug, src.ConsecutiveErrors+1, failReason)
		healCtx, cancelHeal := context.WithTimeout(ctx, s.fetchBudget())
		healResp, hErr := s.worker.Heal(healCtx, workerclient.HealRequest{
			URL:           src.URL,
			OldRecipeYAML: src.RecipeYAML,
			FailureReason: failReason,
			Credentials:   creds,
			ProxyURL:      proxyURL,
		})
		cancelHeal()
		if hErr == nil && healResp != nil && healResp.Healed && strings.TrimSpace(healResp.NewRecipeYAML) != "" {
			s.healAt.Delete(src.ID)
			reason := "ai_heal"
			if !healResp.UsedAI {
				reason = "heuristic_heal"
			}
			pctx, pcancel := persistCtx(ctx)
			_, _ = s.store.UpdateSourceRecipe(pctx, src.ID, healResp.NewRecipeYAML, healResp.LevelUsed, reason)
			pcancel()
			s.recipeCache.Delete(src.ID)
			dbItems := make([]db.Item, 0, len(healResp.PreviewItems))
			for _, wi := range healResp.PreviewItems {
				dbItems = append(dbItems, wi.ToDBItem())
			}
			fresh := s.prepareNewItems(ctx, src, dbItems, creds, proxyURL)
			inserted, _ := s.upsertItems(ctx, src.ID, fresh)
			if inserted > 0 && s.translator != nil {
				s.EnqueueTranslate(src.ID, min(inserted, 10))
			}
			totalLat := time.Since(start).Milliseconds()
			nextSec, nextAt := s.scheduleNextFetch(ctx, src, start, false)
			s.recordResult(ctx, src.ID, healResp.LevelUsed, "healed", "", "", "", len(dbItems), inserted, totalLat, nextSec, nextAt)
			return FetchOutcome{
				SourceID: src.ID, Level: healResp.LevelUsed, Status: "healed", ItemsFound: len(dbItems), ItemsNew: inserted, LatencyMs: totalLat, Healed: true, NextPollSec: nextSec,
			}
		}
		if hErr != nil {
			failReason = fmt.Sprintf("%s (heal failed: %v)", failReason, hErr)
		} else if healResp != nil && healResp.Error != "" {
			failReason = fmt.Sprintf("%s (heal failed: %s)", failReason, healResp.Error)
		}
	}

	level := src.CurrentLevel
	if fetchResp != nil && fetchResp.LevelUsed != "" && !l0TransientErr {
		level = fetchResp.LevelUsed
	}
	return s.recordErrorOutcomeWithRetryAfter(ctx, src, level, failReason, start, l0RetryAfterSec)
}

// healCooldown throttles automatic self-heal attempts per source so a page that keeps failing
// does not trigger a (potentially LLM-backed) heal on every single poll.
const healCooldown = 6 * time.Hour

// claimHealAttempt reports whether an automatic heal may run now for sourceID and, if so, records the attempt.
func (s *Scheduler) claimHealAttempt(sourceID string) bool {
	now := time.Now()
	if last, ok := s.healAt.Load(sourceID); ok && now.Sub(last.(time.Time)) < healCooldown {
		return false
	}
	s.healAt.Store(sourceID, now)
	return true
}

// IsHealableRecipe reports whether generic DOM self-healing may safely replace a source's recipe.
// Native feeds and dedicated social adapters (including x:// wechat:// telegram:// pseudo-URLs) are never healed,
// and neither is any URL on a platform the worker serves through a social adapter: their logged-out pages only
// carry login walls and footers (on X a heal turned Terms/Privacy/Cookie Policy/Imprint/Ads info into "posts").
func IsHealableRecipe(sourceURL string, rec *recipe.Recipe) bool {
	if rec != nil && (rec.Extract.Strategy == "native_feed" || rec.Extract.Strategy == "social_adapter") {
		return false
	}
	low := strings.ToLower(strings.TrimSpace(sourceURL))
	if !strings.HasPrefix(low, "http://") && !strings.HasPrefix(low, "https://") {
		return false
	}
	return !isSocialAdapterHost(extractDomainForAuth(sourceURL))
}

// isSocialAdapterHost mirrors the hosts worker/app/social/base.py:parse_social_url routes to platform adapters.
func isSocialAdapterHost(host string) bool {
	switch host {
	case "x.com", "fxtwitter.com", "www.fxtwitter.com", "vxtwitter.com", "fixupx.com",
		"t.me", "mp.weixin.qq.com", "zhihu.com", "www.zhihu.com", "zhuanlan.zhihu.com", "bsky.app", "www.bsky.app":
		return true
	}
	return host == "xiaohongshu.com" || strings.HasSuffix(host, ".xiaohongshu.com")
}

// recordResult persists a fetch outcome on a detached context so an expired fetch deadline never drops it.
func (s *Scheduler) recordResult(ctx context.Context, sourceID, level, status, errMsg, etag, lastMod string, itemsFound, itemsNew int, latencyMs int64, nextPollSec int, nextFetchAt time.Time) {
	pctx, cancel := persistCtx(ctx)
	defer cancel()
	if err := s.store.RecordFetchResult(pctx, sourceID, level, status, errMsg, etag, lastMod, itemsFound, itemsNew, latencyMs, nextPollSec, nextFetchAt); err != nil {
		log.Printf("[scheduler] record fetch result failed for source=%s: %v", shortID(sourceID), err)
	}
}

func (s *Scheduler) upsertItems(ctx context.Context, sourceID string, items []db.Item) (int, error) {
	if len(items) == 0 {
		return 0, nil
	}
	pctx, cancel := persistCtx(ctx)
	defer cancel()
	return s.store.UpsertItems(pctx, sourceID, items)
}

// prepareNewItems filters the upstream batch down to items not yet stored, then runs full-text
// hydration and live image validation ONLY on those, so steady-state polls of unchanged feeds
// cost zero detail-page fetches and zero image probes. Batch-duplicate placeholder detection still
// considers the whole upstream batch.
func (s *Scheduler) prepareNewItems(ctx context.Context, src *db.Source, items []db.Item, creds *db.CredentialPayload, proxyURL string) []db.Item {
	if len(items) == 0 {
		return nil
	}
	fctx, cancel := persistCtx(ctx)
	fresh := s.store.FilterNewItems(fctx, src.ID, items)
	cancel()
	if len(fresh) == 0 {
		return nil
	}
	if src.FullText && s.worker != nil {
		fresh = s.hydrateFullText(ctx, src, fresh, nil, creds, proxyURL)
	}
	if s.mediaProxy != nil {
		cleaned, _ := s.mediaProxy.CleanSubsetImages(ctx, items, fresh, true)
		return cleaned
	}
	return media.CleanSubsetImagesStatic(items, fresh)
}

func isTransientL0Failure(res *ingest.L0Result, err error) bool {
	if res != nil {
		if res.StatusCode == 429 || res.StatusCode == 500 || res.StatusCode == 502 || res.StatusCode == 503 || res.StatusCode == 504 {
			return true
		}
	}
	if err != nil {
		low := strings.ToLower(err.Error())
		for _, tok := range []string{"timeout", "deadline exceeded", "connection reset", "eof", "temporary", "http 429", "http 502", "http 503", "http 504"} {
			if strings.Contains(low, tok) {
				return true
			}
		}
	}
	return false
}

func (s *Scheduler) recordErrorOutcomeWithRetryAfter(ctx context.Context, src *db.Source, level, errMsg string, start time.Time, retryAfterSec int) FetchOutcome {
	lat := time.Since(start).Milliseconds()
	nextSec, nextAt := s.scheduleNextFetch(ctx, src, start, true)
	if retryAfterSec > 0 {
		if retryAfterSec > 4*3600 {
			retryAfterSec = 4 * 3600
		}
		raAt := time.Now().UTC().Add(time.Duration(retryAfterSec) * time.Second)
		if raAt.After(nextAt) {
			nextAt = raAt
			nextSec = retryAfterSec
		}
	}
	s.recordResult(ctx, src.ID, level, "error", errMsg, "", "", 0, 0, lat, nextSec, nextAt)
	return FetchOutcome{
		SourceID: src.ID, Level: level, Status: "error", LatencyMs: lat, Error: errMsg, NextPollSec: nextSec,
	}
}

// scheduleNextFetch computes the exact next fetch timestamp strictly honoring the user's configured
// poll_interval_sec (re-checked from SQLite in case the user edited settings mid-fetch).
// Normal fetches anchor to fetch start time to prevent cumulative latency drift.
// Consecutive errors apply temporary backoff to next_fetch_at ONLY, never mutating poll_interval_sec.
func (s *Scheduler) scheduleNextFetch(ctx context.Context, src *db.Source, fetchStart time.Time, hadError bool) (int, time.Time) {
	userSec := src.PollIntervalSec
	consecErrs := src.ConsecutiveErrors
	pctx, cancel := persistCtx(ctx)
	defer cancel()
	if latest, err := s.store.GetSourceLight(pctx, src.ID); err == nil && latest != nil {
		if latest.PollIntervalSec > 0 {
			userSec = latest.PollIntervalSec
		}
		consecErrs = latest.ConsecutiveErrors
	}
	delaySec := s.computeNextDelaySec(userSec, consecErrs, hadError)
	now := time.Now().UTC()
	nextAt := fetchStart.UTC().Add(time.Duration(delaySec) * time.Second)
	// Guard against tight retry loops if a fetch itself lasted longer than the configured interval.
	minFloor := now.Add(15 * time.Second)
	if delaySec < 15 {
		minFloor = now.Add(time.Duration(delaySec) * time.Second)
	}
	if nextAt.Before(minFloor) {
		nextAt = minFloor
	}
	return delaySec, nextAt
}

func (s *Scheduler) computeNextDelaySec(userIntervalSec int, consecutiveErrors int, hadError bool) int {
	minSec := int(s.cfg.MinPollInterval.Seconds())
	if minSec <= 0 {
		minSec = 60
	}
	maxSec := int(s.cfg.MaxPollInterval.Seconds())
	if maxSec < minSec {
		maxSec = 86400
	}
	defSec := int(s.cfg.DefaultPollInterval.Seconds())
	if defSec <= 0 {
		defSec = 1800
	}

	baseSec := userIntervalSec
	if baseSec <= 0 {
		baseSec = defSec
	}
	if baseSec < minSec {
		baseSec = minSec
	}
	if baseSec > maxSec {
		baseSec = maxSec
	}

	if !hadError {
		// Strictly honor the user's configured refresh frequency with zero drift or random jitter!
		return baseSec
	}

	// On first single transient failure, retry right at the user's normal interval;
	// only gently back off next_fetch_at on repeated consecutive failures (capped at max(baseSec, 4h)).
	if consecutiveErrors <= 0 {
		return baseSec
	}
	mult := 2
	if consecutiveErrors >= 2 {
		mult = 4
	}
	backoff := baseSec * mult
	capSec := max(baseSec, 4*3600)
	if capSec > maxSec {
		capSec = maxSec
	}
	if backoff > capSec {
		backoff = capSec
	}
	return backoff
}

func (s *Scheduler) waitDomainLimit(ctx context.Context, targetURL string) {
	host := rateLimitKey(targetURL)
	if host == "" {
		return
	}
	minGap := s.cfg.DomainMinInterval
	if minGap <= 0 {
		return
	}

	s.domainMu.Lock()
	last := s.domainHit[host]
	now := time.Now()
	wait := time.Until(last.Add(minGap))
	if wait > 0 {
		s.domainHit[host] = last.Add(minGap)
	} else {
		s.domainHit[host] = now
	}
	s.domainMu.Unlock()

	if wait > 0 {
		select {
		case <-time.After(wait):
		case <-ctx.Done():
		}
	}
}

func (s *Scheduler) pruneDomainHits() {
	cutoff := time.Now().Add(-1 * time.Hour)
	s.domainMu.Lock()
	defer s.domainMu.Unlock()
	for k, t := range s.domainHit {
		if t.Before(cutoff) {
			delete(s.domainHit, k)
		}
	}
}

// extractDomainForAuth maps target URLs (including wechat:// and telegram:// schemes) to Vault credential domains.
func extractDomainForAuth(rawURL string) string {
	low := strings.ToLower(strings.TrimSpace(rawURL))
	if strings.HasPrefix(low, "wechat://") {
		return "mp.weixin.qq.com"
	}
	if strings.HasPrefix(low, "telegram://") || strings.HasPrefix(low, "tg://") {
		return "t.me"
	}
	if strings.HasPrefix(low, "x://") {
		return "x.com"
	}
	u, err := url.Parse(rawURL)
	if err != nil || u.Hostname() == "" {
		return ""
	}
	host := strings.ToLower(u.Hostname())
	if host == "twitter.com" || host == "www.twitter.com" || host == "mobile.twitter.com" || host == "www.x.com" {
		return "x.com"
	}
	if host == "www.t.me" || host == "telegram.me" || host == "www.telegram.me" || host == "telegram.dog" || host == "www.telegram.dog" {
		return "t.me"
	}
	return host
}

// rateLimitKey maps a source URL (including x:// wechat:// telegram:// pseudo-URLs) to the host whose
// politeness gap and worker-slot share it consumes.
func rateLimitKey(rawURL string) string {
	return extractDomainForAuth(rawURL)
}

// ResolveCredentials decrypts matching domain or root-domain BYOC credentials from the AES-256-GCM Vault.
func (s *Scheduler) ResolveCredentials(ctx context.Context, targetURL string) *db.CredentialPayload {
	host := extractDomainForAuth(targetURL)
	if host == "" {
		return nil
	}
	candidates := []string{host}
	parts := strings.Split(host, ".")
	if len(parts) > 2 {
		candidates = append(candidates, strings.Join(parts[len(parts)-2:], "."))
	}
	if host == "x.com" {
		candidates = append(candidates, "twitter.com")
	}
	if host == "t.me" {
		candidates = append(candidates, "telegram.me")
	}
	for _, dom := range candidates {
		cred, err := s.store.GetCredentialByDomain(ctx, dom)
		if err == nil && cred != nil {
			plain, err := s.vault.Decrypt(cred.EncryptedBlob)
			if err == nil {
				var payload db.CredentialPayload
				if json.Unmarshal(plain, &payload) == nil {
					return &payload
				}
			}
		}
	}
	return nil
}

// ResolveProxyURL determines the egress proxy for a source (credential override -> source egress -> default residential proxy).
func (s *Scheduler) ResolveProxyURL(src *db.Source, creds *db.CredentialPayload) string {
	if creds != nil && creds.ProxyURL != "" {
		return creds.ProxyURL
	}
	if src != nil && strings.HasPrefix(src.EgressProfile, "proxy:") {
		return strings.TrimPrefix(src.EgressProfile, "proxy:")
	}
	if src != nil && src.EgressProfile == "residential" && s.cfg.DefaultProxy != "" {
		return s.cfg.DefaultProxy
	}
	return ""
}

func buildAuthHeaders(base map[string]string, creds *db.CredentialPayload) map[string]string {
	out := make(map[string]string)
	for k, v := range base {
		out[k] = v
	}
	if creds != nil {
		for k, v := range creds.Headers {
			out[k] = v
		}
		if creds.Cookies != "" {
			out["Cookie"] = creds.Cookies
		}
	}
	return out
}

// isHealableLayoutFailure distinguishes structural/layout breakages (where AI self-healing helps)
// from transient network/5xx/429/WAF failures (where healing would waste tokens or corrupt a working recipe).
func isHealableLayoutFailure(reason string) bool {
	low := strings.ToLower(reason)
	for _, nonHealable := range []string{
		"http 429", "http 500", "http 502", "http 503", "http 504",
		"http 403", "http 401", "blocked", "waf_",
		"timeout", "deadline exceeded", "connection refused", "connection reset",
		"no such host", "eof", "worker call", "worker unavailable",
	} {
		if strings.Contains(low, nonHealable) {
			return false
		}
	}
	return true
}

// HydrateItems exposes bounded batch full-text hydration for newly imported RSS sources.
func (s *Scheduler) HydrateItems(ctx context.Context, src *db.Source, items []db.Item, creds *db.CredentialPayload, proxyURL string) []db.Item {
	return s.hydrateOnlyNewItems(ctx, src, items, creds, proxyURL)
}

// hydrateOnlyNewItems checks SQLite to find genuinely unseen items first, then hydrates their full text.
func (s *Scheduler) hydrateOnlyNewItems(ctx context.Context, src *db.Source, items []db.Item, creds *db.CredentialPayload, proxyURL string) []db.Item {
	if !src.FullText || s.worker == nil || len(items) == 0 {
		return items
	}
	newOnes := s.store.FilterNewItems(ctx, src.ID, items)
	if len(newOnes) == 0 {
		return items
	}
	newSet := make(map[string]bool, len(newOnes))
	for _, it := range newOnes {
		newSet[db.CanonicalizeURL(it.CanonicalURL)] = true
	}
	return s.hydrateFullText(ctx, src, items, newSet, creds, proxyURL)
}

// hydrateFullText concurrently hydrates full-text via /v1/fulltext/batch inside a bounded 15s sub-context
// (7s per article on the fallback path) so one slow detail page NEVER stalls or aborts saving the feed.
// When onlyCanon is non-nil, only items whose canonical URL is in the set are hydrated.
// The source URL is forwarded so the worker only attaches BYOC cookies/auth headers to same-site articles.
func (s *Scheduler) hydrateFullText(ctx context.Context, src *db.Source, items []db.Item, onlyCanon map[string]bool, creds *db.CredentialPayload, proxyURL string) []db.Item {
	if !src.FullText || s.worker == nil || len(items) == 0 {
		return items
	}
	var targetIndices []int
	for i := range items {
		if len(targetIndices) >= 8 {
			break
		}
		canon := db.CanonicalizeURL(items[i].CanonicalURL)
		if canon == "" || len([]rune(items[i].ContentText)) > 600 {
			continue
		}
		if onlyCanon != nil && !onlyCanon[canon] {
			continue
		}
		if low := strings.ToLower(canon); !strings.HasPrefix(low, "http://") && !strings.HasPrefix(low, "https://") {
			continue
		}
		targetIndices = append(targetIndices, i)
	}
	if len(targetIndices) == 0 {
		return items
	}

	totalCtx, totalCancel := context.WithTimeout(ctx, 15*time.Second)
	defer totalCancel()

	// Fast path: single HTTP round-trip batch full-text hydration over worker's pooled HTTP/2 sessions!
	urls := make([]string, len(targetIndices))
	for j, idx := range targetIndices {
		urls[j] = items[idx].CanonicalURL
	}
	if batchResp, err := s.worker.FullTextBatch(totalCtx, workerclient.BatchFullTextRequest{
		URLs:           urls,
		SourceURL:      firstHTTPURL(src.SiteURL, src.URL),
		Credentials:    creds,
		ProxyURL:       proxyURL,
		MaxConcurrency: 5,
	}); err == nil && batchResp != nil && len(batchResp.Results) == len(targetIndices) {
		for j, idx := range targetIndices {
			resp := batchResp.Results[j]
			if resp.ContentHTML != "" {
				items[idx].ContentHTML = resp.ContentHTML
				items[idx].ContentText = resp.ContentText
				if items[idx].Author == "" && resp.Author != "" {
					items[idx].Author = resp.Author
				}
				if items[idx].ImageURL == "" && resp.ImageURL != "" {
					items[idx].ImageURL = resp.ImageURL
				}
			}
		}
		return items
	}

	// Graceful fallback to per-article /v1/fulltext (compatible with older/mock workers).
	sem := make(chan struct{}, 4)
	var wg sync.WaitGroup
	for _, idx := range targetIndices {
		i := idx
		wg.Add(1)
		go func() {
			defer wg.Done()
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
			case <-totalCtx.Done():
				return
			}
			artCtx, artCancel := context.WithTimeout(totalCtx, 7*time.Second)
			defer artCancel()
			resp, err := s.worker.FullText(artCtx, workerclient.FullTextRequest{
				URL:         items[i].CanonicalURL,
				SourceURL:   firstHTTPURL(src.SiteURL, src.URL),
				Credentials: creds,
				ProxyURL:    proxyURL,
			})
			if err == nil && resp != nil && resp.ContentHTML != "" {
				items[i].ContentHTML = resp.ContentHTML
				items[i].ContentText = resp.ContentText
				if items[i].Author == "" && resp.Author != "" {
					items[i].Author = resp.Author
				}
				if items[i].ImageURL == "" && resp.ImageURL != "" {
					items[i].ImageURL = resp.ImageURL
				}
			}
		}()
	}
	wg.Wait()
	return items
}

// firstHTTPURL returns the first candidate that is a real http(s) URL (pseudo social schemes are skipped).
func firstHTTPURL(candidates ...string) string {
	for _, c := range candidates {
		low := strings.ToLower(strings.TrimSpace(c))
		if strings.HasPrefix(low, "http://") || strings.HasPrefix(low, "https://") {
			return strings.TrimSpace(c)
		}
	}
	return ""
}
