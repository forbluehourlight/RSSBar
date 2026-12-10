package scheduler

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/config"
	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/ingest"
	"github.com/forbluehourlight/RSSBar/core/internal/recipe"
	"github.com/forbluehourlight/RSSBar/core/internal/workerclient"
)

// FetchOutcome describes the result of fetching a single source (for API callers & logs).
type FetchOutcome struct {
	SourceID    string `json:"source_id"`
	Level       string `json:"level"`
	Status      string `json:"status"` // ok | not_modified | healed | error
	ItemsFound  int    `json:"items_found"`
	ItemsNew    int    `json:"items_new"`
	LatencyMs   int64  `json:"latency_ms"`
	Healed      bool   `json:"healed,omitempty"`
	Error       string `json:"error,omitempty"`
	NextPollSec int    `json:"next_poll_sec"`
}

// Scheduler orchestrates asynchronous polling, per-domain rate limiting,
// L0-to-L3 escalation, adaptive backoff, and AI self-healing.
type Scheduler struct {
	cfg       config.Config
	store     *db.Store
	vault     *crypto.Vault
	l0        *ingest.L0Fetcher
	worker    *workerclient.Client
	sem       chan struct{}
	domainMu  sync.Mutex
	domainHit map[string]time.Time
	inflight  sync.Map // sourceID -> bool
}

func New(cfg config.Config, store *db.Store, vault *crypto.Vault, l0 *ingest.L0Fetcher, worker *workerclient.Client) *Scheduler {
	conc := cfg.MaxConcurrentFetch
	if conc <= 0 {
		conc = 4
	}
	return &Scheduler{
		cfg:       cfg,
		store:     store,
		vault:     vault,
		l0:        l0,
		worker:    worker,
		sem:       make(chan struct{}, conc),
		domainHit: make(map[string]time.Time),
	}
}

// Start runs the background polling loop until ctx is cancelled.
func (s *Scheduler) Start(ctx context.Context) {
	tick := s.cfg.SchedulerTick
	if tick < 5*time.Second {
		tick = 15 * time.Second
	}
	ticker := time.NewTicker(tick)
	defer ticker.Stop()

	log.Printf("[scheduler] started (tick=%s, max_concurrency=%d, domain_interval=%s)",
		tick, cap(s.sem), s.cfg.DomainMinInterval)

	// Run one immediate check shortly after startup.
	s.runDueOnce(ctx)

	for {
		select {
		case <-ctx.Done():
			log.Printf("[scheduler] stopping")
			return
		case <-ticker.C:
			s.runDueOnce(ctx)
		}
	}
}

func (s *Scheduler) runDueOnce(ctx context.Context) {
	due, err := s.store.ListDueSources(ctx, time.Now().UTC(), cap(s.sem)*2)
	if err != nil {
		log.Printf("[scheduler] list due sources error: %v", err)
		return
	}
	for _, src := range due {
		srcCopy := src
		if _, loaded := s.inflight.LoadOrStore(srcCopy.ID, true); loaded {
			continue
		}
		select {
		case s.sem <- struct{}{}:
			go func() {
				defer func() {
					<-s.sem
					s.inflight.Delete(srcCopy.ID)
				}()
				runCtx, cancel := context.WithTimeout(ctx, s.cfg.WorkerTimeout+15*time.Second)
				defer cancel()
				out := s.FetchSource(runCtx, &srcCopy)
				log.Printf("[scheduler] source=%s slug=%s level=%s status=%s found=%d new=%d latency=%dms",
					srcCopy.ID[:8], srcCopy.Slug, out.Level, out.Status, out.ItemsFound, out.ItemsNew, out.LatencyMs)
			}()
		default:
			// All worker slots busy; leave remaining sources for next tick.
			s.inflight.Delete(srcCopy.ID)
			return
		}
	}
}

// FetchSource executes the full L0 -> Worker (L1/L2/L3) -> AI Self-Heal pipeline for a single source.
func (s *Scheduler) FetchSource(ctx context.Context, src *db.Source) FetchOutcome {
	start := time.Now()
	if src.Type != db.SourceTypeWeb {
		return FetchOutcome{
			SourceID: src.ID,
			Level:    src.CurrentLevel,
			Status:   "ok",
		}
	}

	s.waitDomainLimit(ctx, src.URL)

	var rec *recipe.Recipe
	if strings.TrimSpace(src.RecipeYAML) != "" {
		parsed, err := recipe.ParseYAML(src.RecipeYAML)
		if err == nil {
			rec = parsed
		}
	}

	creds := s.resolveCredentials(ctx, src.URL)
	proxyURL := s.resolveProxyURL(src, creds)

	// Step 1: Try ultra-lightweight L0 in pure Go if strategy is native_feed or sitemap and no proxy override forces worker.
	if rec != nil && (rec.Extract.Strategy == "native_feed" || rec.Extract.Strategy == "sitemap") &&
		(rec.Fetch.MinLevel == "" || rec.Fetch.MinLevel == "L0") && proxyURL == "" {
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
				nextSec := s.computeAdaptiveInterval(src.PollIntervalSec, false, false)
				nextAt := time.Now().UTC().Add(time.Duration(nextSec) * time.Second)
				_ = s.store.RecordFetchResult(ctx, src.ID, "L0", "not_modified", "", l0Res.ETag, l0Res.LastModified, 0, 0, lat, nextSec, nextAt)
				return FetchOutcome{
					SourceID: src.ID, Level: "L0", Status: "not_modified", LatencyMs: lat, NextPollSec: nextSec,
				}
			}

			items := l0Res.Items
			// Optional full-text hydration via Python worker if requested and items lack body HTML.
			if src.FullText && s.worker != nil && len(items) > 0 {
				items = s.hydrateFullTextIfNeeded(ctx, items, creds, proxyURL)
			}

			inserted, err := s.store.UpsertItems(ctx, src.ID, items)
			if err == nil {
				nextSec := s.computeAdaptiveInterval(src.PollIntervalSec, inserted > 0, false)
				nextAt := time.Now().UTC().Add(time.Duration(nextSec) * time.Second)
				_ = s.store.RecordFetchResult(ctx, src.ID, "L0", "ok", "", l0Res.ETag, l0Res.LastModified, len(items), inserted, lat, nextSec, nextAt)
				return FetchOutcome{
					SourceID: src.ID, Level: "L0", Status: "ok", ItemsFound: len(items), ItemsNew: inserted, LatencyMs: lat, NextPollSec: nextSec,
				}
			}
		}
		// If L0 failed (e.g. 403 WAF / TLS block), fall through to Python Worker (L1+)!
		log.Printf("[scheduler] L0 failed for %s (%v), escalating to Python worker L1+", src.Slug, l0Err)
	}

	// Step 2: Escalate to Python Worker (L1 TLS impersonation -> L2 Lightpanda -> L3 Stealth).
	if s.worker == nil {
		return s.recordErrorOutcome(ctx, src, "L0", "worker unavailable and L0 failed", start)
	}

	fetchResp, err := s.worker.Fetch(ctx, workerclient.FetchRequest{
		URL:          src.URL,
		RecipeYAML:   src.RecipeYAML,
		ETag:         src.ETag,
		LastModified: src.LastModified,
		FullText:     src.FullText,
		Credentials:  creds,
		ProxyURL:     proxyURL,
	})
	lat := time.Since(start).Milliseconds()

	if err == nil && fetchResp != nil {
		if fetchResp.Status == "not_modified" {
			nextSec := s.computeAdaptiveInterval(src.PollIntervalSec, false, false)
			nextAt := time.Now().UTC().Add(time.Duration(nextSec) * time.Second)
			_ = s.store.RecordFetchResult(ctx, src.ID, fetchResp.LevelUsed, "not_modified", "", fetchResp.ETag, fetchResp.LastModified, 0, 0, lat, nextSec, nextAt)
			return FetchOutcome{
				SourceID: src.ID, Level: fetchResp.LevelUsed, Status: "not_modified", LatencyMs: lat, NextPollSec: nextSec,
			}
		}

		minItems := 1
		if rec != nil && rec.Health.MinItems > 0 {
			minItems = rec.Health.MinItems
		}
		if fetchResp.Status == "ok" && len(fetchResp.Items) >= minItems {
			// If Scrapling-inspired adaptive fingerprinting relocated elements, persist the updated recipe!
			if fetchResp.AdaptiveRelocated && strings.TrimSpace(fetchResp.UpdatedRecipeYAML) != "" {
				_, _ = s.store.UpdateSourceRecipe(ctx, src.ID, fetchResp.UpdatedRecipeYAML, fetchResp.LevelUsed, "adaptive_relocate")
			}
			dbItems := make([]db.Item, 0, len(fetchResp.Items))
			for _, wi := range fetchResp.Items {
				dbItems = append(dbItems, wi.ToDBItem())
			}
			inserted, upErr := s.store.UpsertItems(ctx, src.ID, dbItems)
			if upErr == nil {
				nextSec := s.computeAdaptiveInterval(src.PollIntervalSec, inserted > 0, false)
				nextAt := time.Now().UTC().Add(time.Duration(nextSec) * time.Second)
				_ = s.store.RecordFetchResult(ctx, src.ID, fetchResp.LevelUsed, "ok", "", fetchResp.ETag, fetchResp.LastModified, len(dbItems), inserted, lat, nextSec, nextAt)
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

	// Step 3: Automatic AI Self-Healing trigger when consecutive errors cross threshold.
	healThreshold := 2
	if rec != nil && rec.Health.FailThresholdToHeal > 0 {
		healThreshold = rec.Health.FailThresholdToHeal
	}
	if src.AutoHeal && src.ConsecutiveErrors+1 >= healThreshold && strings.TrimSpace(src.RecipeYAML) != "" {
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
			inserted, _ := s.store.UpsertItems(ctx, src.ID, dbItems)
			totalLat := time.Since(start).Milliseconds()
			nextSec := s.computeAdaptiveInterval(src.PollIntervalSec, inserted > 0, false)
			nextAt := time.Now().UTC().Add(time.Duration(nextSec) * time.Second)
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
	if fetchResp != nil && fetchResp.LevelUsed != "" {
		level = fetchResp.LevelUsed
	}
	return s.recordErrorOutcome(ctx, src, level, failReason, start)
}

func (s *Scheduler) recordErrorOutcome(ctx context.Context, src *db.Source, level, errMsg string, start time.Time) FetchOutcome {
	lat := time.Since(start).Milliseconds()
	nextSec := s.computeAdaptiveInterval(src.PollIntervalSec, false, true)
	nextAt := time.Now().UTC().Add(time.Duration(nextSec) * time.Second)
	_ = s.store.RecordFetchResult(ctx, src.ID, level, "error", errMsg, "", "", 0, 0, lat, nextSec, nextAt)
	return FetchOutcome{
		SourceID: src.ID, Level: level, Status: "error", LatencyMs: lat, Error: errMsg, NextPollSec: nextSec,
	}
}

func (s *Scheduler) computeAdaptiveInterval(currentSec int, hadNewItems bool, hadError bool) int {
	minSec := int(s.cfg.MinPollInterval.Seconds())
	maxSec := int(s.cfg.MaxPollInterval.Seconds())
	defSec := int(s.cfg.DefaultPollInterval.Seconds())
	if currentSec <= 0 {
		currentSec = defSec
	}

	next := float64(currentSec)
	switch {
	case hadError:
		next = next * 1.8
	case hadNewItems:
		next = next * 0.75
	default:
		next = next * 1.25
	}

	// Add ±15% jitter to prevent robotic thundering-herd polling signatures.
	jitter := 0.85 + rand.Float64()*0.30
	next = next * jitter

	out := int(next)
	if out < minSec {
		out = minSec
	}
	if out > maxSec {
		out = maxSec
	}
	return out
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

func (s *Scheduler) resolveCredentials(ctx context.Context, targetURL string) *db.CredentialPayload {
	u, err := url.Parse(targetURL)
	if err != nil || u.Hostname() == "" {
		return nil
	}
	host := strings.ToLower(u.Hostname())
	candidates := []string{host}
	parts := strings.Split(host, ".")
	if len(parts) > 2 {
		candidates = append(candidates, strings.Join(parts[len(parts)-2:], "."))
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

func (s *Scheduler) resolveProxyURL(src *db.Source, creds *db.CredentialPayload) string {
	if creds != nil && creds.ProxyURL != "" {
		return creds.ProxyURL
	}
	if strings.HasPrefix(src.EgressProfile, "proxy:") {
		return strings.TrimPrefix(src.EgressProfile, "proxy:")
	}
	if src.EgressProfile == "residential" && s.cfg.DefaultProxy != "" {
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

func (s *Scheduler) hydrateFullTextIfNeeded(ctx context.Context, items []db.Item, creds *db.CredentialPayload, proxyURL string) []db.Item {
	// Cap full-text hydration per run to 5 newest items to protect lite VPS latency/bandwidth.
	hydrated := 0
	for i := range items {
		if hydrated >= 5 {
			break
		}
		if items[i].CanonicalURL == "" || len([]rune(items[i].ContentText)) > 500 {
			continue
		}
		// Build a minimal single-page full-text call using worker /v1/fetch? Actually we leave heavy full-text
		// inside worker Fetch when FullText=true; for L0 items with short summaries, invoke worker Fetch with a single-item hydration recipe.
		hydrated++
		singleRecipe := fmt.Sprintf("id: fulltext\nversion: 1\nmatch:\n  url: %q\nfetch:\n  min_level: L1\nextract:\n  strategy: native_feed\nenrich:\n  full_text: true\n", items[i].CanonicalURL)
		resp, err := s.worker.Fetch(ctx, workerclient.FetchRequest{
			URL:         items[i].CanonicalURL,
			RecipeYAML:  singleRecipe,
			FullText:    true,
			Credentials: creds,
			ProxyURL:    proxyURL,
		})
		if err == nil && resp != nil && len(resp.Items) > 0 && resp.Items[0].ContentHTML != "" {
			items[i].ContentHTML = resp.Items[0].ContentHTML
			items[i].ContentText = resp.Items[0].ContentText
			if items[i].Author == "" {
				items[i].Author = resp.Items[0].Author
			}
			if items[i].ImageURL == "" {
				items[i].ImageURL = resp.Items[0].ImageURL
			}
		}
	}
	return items
}
