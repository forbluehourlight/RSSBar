package scheduler

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/url"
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
	inflight    sync.Map // sourceID -> bool
	recipeCache sync.Map // sourceID -> cachedRecipe
	l0ProbeAt   sync.Map // sourceID -> time.Time (periodic L1 -> L0 decay probe)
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

func (s *Scheduler) cleanItemsImages(ctx context.Context, items []db.Item) []db.Item {
	if len(items) == 0 {
		return items
	}
	if s != nil && s.mediaProxy != nil {
		cleaned, _ := s.mediaProxy.CleanItemsImages(ctx, items, true)
		return cleaned
	}
	return media.CleanItemsImagesStatic(items, nil)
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
		if isL0Candidate(&srcCopy) {
			targetSem = s.l0Sem
		}
		select {
		case targetSem <- struct{}{}:
			s.bgWG.Add(1)
			go func(sem chan struct{}) {
				defer s.bgWG.Done()
				defer func() {
					<-sem
					s.signalDrainIfBacklog()
				}()
				runCtx, cancel := context.WithTimeout(ctx, s.cfg.WorkerTimeout+15*time.Second)
				defer cancel()
				out := s.FetchSource(runCtx, &srcCopy)
				log.Printf("[scheduler] source=%s slug=%s level=%s status=%s found=%d new=%d latency=%dms",
					srcCopy.ID[:8], srcCopy.Slug, out.Level, out.Status, out.ItemsFound, out.ItemsNew, out.LatencyMs)
			}(targetSem)
		default:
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
func (s *Scheduler) FetchSource(ctx context.Context, src *db.Source) FetchOutcome {
	start := time.Now()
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

	rec := s.getParsedRecipe(src)

	creds := s.ResolveCredentials(ctx, src.URL)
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
			l0Res, l0Err = s.l0.FetchNativeFeed(ctx, rec.Match.URL, src.ETag, src.LastModified, headers)
		} else {
			l0Res, l0Err = s.l0.FetchSitemap(ctx, rec.Match.URL, src.ETag, src.LastModified, headers, rec.Enrich.MaxItems)
		}

		if l0Err == nil && l0Res != nil {
			lat := time.Since(start).Milliseconds()
			if l0Res.NotModified {
				nextSec, nextAt := s.scheduleNextFetch(ctx, src, start, false)
				_ = s.store.RecordFetchResult(ctx, src.ID, "L0", "not_modified", "", l0Res.ETag, l0Res.LastModified, 0, 0, lat, nextSec, nextAt)
				return FetchOutcome{
					SourceID: src.ID, Level: "L0", Status: "not_modified", LatencyMs: lat, NextPollSec: nextSec,
				}
			}

			items := s.hydrateOnlyNewItems(ctx, src, l0Res.Items, creds, proxyURL)
			items = s.cleanItemsImages(ctx, items)
			inserted, err := s.store.UpsertItems(ctx, src.ID, items)
			if err == nil {
				if inserted > 0 && s.translator != nil {
					s.EnqueueTranslate(src.ID, min(inserted, 10))
				}
				nextSec, nextAt := s.scheduleNextFetch(ctx, src, start, false)
				_ = s.store.RecordFetchResult(ctx, src.ID, "L0", "ok", "", l0Res.ETag, l0Res.LastModified, len(items), inserted, lat, nextSec, nextAt)
				return FetchOutcome{
					SourceID: src.ID, Level: "L0", Status: "ok", ItemsFound: len(items), ItemsNew: inserted, LatencyMs: lat, NextPollSec: nextSec,
				}
			}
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
	fetchResp, err := s.worker.Fetch(ctx, workerclient.FetchRequest{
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
			_ = s.store.RecordFetchResult(ctx, src.ID, fetchResp.LevelUsed, "auth_expired", fetchResp.Error, "", "", 0, 0, lat, src.PollIntervalSec, nextAt)
			if s.alerter != nil {
				s.bgWG.Add(1)
				go func(sid, sname, sdom, serr string) {
					defer s.bgWG.Done()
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
			_ = s.store.RecordFetchResult(ctx, src.ID, persistedLevel, "not_modified", "", fetchResp.ETag, fetchResp.LastModified, 0, 0, lat, nextSec, nextAt)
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
				_, _ = s.store.UpdateSourceRecipe(ctx, src.ID, fetchResp.UpdatedRecipeYAML, fetchResp.LevelUsed, "adaptive_relocate")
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
			dbItems = s.hydrateOnlyNewItems(ctx, src, dbItems, creds, proxyURL)
			dbItems = s.cleanItemsImages(ctx, dbItems)
			inserted, upErr := s.store.UpsertItems(ctx, src.ID, dbItems)
			if upErr == nil {
				if inserted > 0 && s.translator != nil {
					s.EnqueueTranslate(src.ID, min(inserted, 10))
				}
				// If L0 only failed transiently (5xx/429/timeout), keep current_level='L0' so next poll returns to fast Go L0!
				persistedLevel := fetchResp.LevelUsed
				if l0TransientErr && (src.CurrentLevel == "" || src.CurrentLevel == "L0") {
					persistedLevel = "L0"
				}
				nextSec, nextAt := s.scheduleNextFetch(ctx, src, start, false)
				_ = s.store.RecordFetchResult(ctx, src.ID, persistedLevel, "ok", "", fetchResp.ETag, fetchResp.LastModified, len(dbItems), inserted, lat, nextSec, nextAt)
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
	// NEVER for explicit native_feed RSS imports or transient 5xx/429/network timeouts or WAF challenges.
	healThreshold := 2
	if rec != nil && rec.Health.FailThresholdToHeal > 0 {
		healThreshold = rec.Health.FailThresholdToHeal
	}
	isNativeFeed := rec != nil && rec.Extract.Strategy == "native_feed"
	if src.AutoHeal && !isNativeFeed && src.ConsecutiveErrors+1 >= healThreshold && isHealableLayoutFailure(failReason) {
		log.Printf("[scheduler] triggering AI auto-heal for source=%s (errors=%d, reason=%s)", src.Slug, src.ConsecutiveErrors+1, failReason)
		healResp, hErr := s.worker.Heal(ctx, workerclient.HealRequest{
			URL:           src.URL,
			OldRecipeYAML: src.RecipeYAML,
			FailureReason: failReason,
			Credentials:   creds,
			ProxyURL:      proxyURL,
		})
		if hErr == nil && healResp != nil && healResp.Healed && strings.TrimSpace(healResp.NewRecipeYAML) != "" {
			reason := "ai_heal"
			if !healResp.UsedAI {
				reason = "heuristic_heal"
			}
			_, _ = s.store.UpdateSourceRecipe(ctx, src.ID, healResp.NewRecipeYAML, healResp.LevelUsed, reason)
			dbItems := make([]db.Item, 0, len(healResp.PreviewItems))
			for _, wi := range healResp.PreviewItems {
				dbItems = append(dbItems, wi.ToDBItem())
			}
			dbItems = s.hydrateOnlyNewItems(ctx, src, dbItems, creds, proxyURL)
			dbItems = s.cleanItemsImages(ctx, dbItems)
			inserted, _ := s.store.UpsertItems(ctx, src.ID, dbItems)
			if inserted > 0 && s.translator != nil {
				s.EnqueueTranslate(src.ID, min(inserted, 10))
			}
			totalLat := time.Since(start).Milliseconds()
			nextSec, nextAt := s.scheduleNextFetch(ctx, src, start, false)
			_ = s.store.RecordFetchResult(ctx, src.ID, healResp.LevelUsed, "healed", "", "", "", len(dbItems), inserted, totalLat, nextSec, nextAt)
			return FetchOutcome{
				SourceID: src.ID, Level: healResp.LevelUsed, Status: "healed", ItemsFound: len(dbItems), ItemsNew: inserted, LatencyMs: totalLat, Healed: true, NextPollSec: nextSec,
			}
		}
		if hErr != nil {
			failReason = fmt.Sprintf("%s (heal failed: %v)", failReason, hErr)
		}
	}

	level := src.CurrentLevel
	if fetchResp != nil && fetchResp.LevelUsed != "" && !l0TransientErr {
		level = fetchResp.LevelUsed
	}
	return s.recordErrorOutcomeWithRetryAfter(ctx, src, level, failReason, start, l0RetryAfterSec)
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
	_ = s.store.RecordFetchResult(ctx, src.ID, level, "error", errMsg, "", "", 0, 0, lat, nextSec, nextAt)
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
	if latest, err := s.store.GetSourceLight(ctx, src.ID); err == nil && latest != nil {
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
	u, err := url.Parse(targetURL)
	if err != nil || u.Host == "" {
		return
	}
	host := strings.ToLower(u.Hostname())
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

// hydrateOnlyNewItems checks SQLite to find genuinely unseen items first,
// then concurrently hydrates full-text via /v1/fulltext inside a bounded 15s sub-context
// (7s per article) so one slow detail page NEVER stalls or aborts saving the feed!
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

	var targetIndices []int
	for i := range items {
		if len(targetIndices) >= 8 {
			break
		}
		canon := db.CanonicalizeURL(items[i].CanonicalURL)
		if canon == "" || !newSet[canon] || len([]rune(items[i].ContentText)) > 600 {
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
