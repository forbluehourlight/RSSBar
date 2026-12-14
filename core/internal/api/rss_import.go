package api

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/ingest"
	"github.com/forbluehourlight/RSSBar/core/internal/media"
	"github.com/forbluehourlight/RSSBar/core/internal/netutil"
	"github.com/forbluehourlight/RSSBar/core/internal/recipe"
	"github.com/forbluehourlight/RSSBar/core/internal/translate"
	"github.com/forbluehourlight/RSSBar/core/internal/workerclient"
)

// --- External RSS / Atom / JSON Feed & OPML Import + Re-Publishing API ---

type rssProbeInput struct {
	URL      string            `json:"url"`
	Headers  map[string]string `json:"headers,omitempty"`
	ProxyURL string            `json:"proxy_url,omitempty"`
}

type existingSourceRef struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Slug   string `json:"slug"`
	RSSURL string `json:"rss_url"`
}

type rssProbeOutcome struct {
	OK              bool                      `json:"ok"`
	FeedURL         string                    `json:"feed_url"`
	SiteURL         string                    `json:"site_url"`
	Title           string                    `json:"title"`
	Description     string                    `json:"description"`
	IconURL         string                    `json:"icon_url,omitempty"`
	FeedType        string                    `json:"feed_type"` // rss | atom | json
	FeedVersion     string                    `json:"feed_version,omitempty"`
	LevelUsed       string                    `json:"level_used"` // L0 | L1
	ETag            string                    `json:"etag,omitempty"`
	LastModified    string                    `json:"last_modified,omitempty"`
	ItemCount       int                       `json:"item_count"`
	PreviewItems    []workerclient.WorkerItem `json:"preview_items"`
	AllItems        []db.Item                 `json:"-"`
	DiscoveredFeeds []ingest.FeedCandidate    `json:"discovered_feeds,omitempty"`
	ExistingSource  *existingSourceRef        `json:"existing_source,omitempty"`
	SuggestedSlug   string                    `json:"suggested_slug"`
	LatencyMs       int64                     `json:"latency_ms"`
	Notes           []string                  `json:"notes,omitempty"`
	Error           string                    `json:"error,omitempty"`
}

type rssImportTranslationInput struct {
	Enabled        bool   `json:"enabled"`
	TranslatorID   string `json:"translator_id"`
	TargetLang     string `json:"target_lang"`
	Mode           string `json:"mode"` // bilingual | translated_only
	TranslateBody  *bool  `json:"translate_body"`
	TranslateNow   *bool  `json:"translate_now"`
	TranslateLimit int    `json:"translate_limit"`
}

type rssImportInput struct {
	URL           string                     `json:"url"`
	Name          string                     `json:"name"`
	Slug          string                     `json:"slug"`
	Description   string                     `json:"description"`
	SiteURL       string                     `json:"site_url"`
	IconURL       string                     `json:"icon_url"`
	Tags          []string                   `json:"tags"`
	LevelUsed     string                     `json:"level_used"`
	FullText      bool                       `json:"full_text"`
	ProxyMedia    *bool                      `json:"proxy_media"`
	PollMinutes   int                        `json:"poll_minutes"`
	Headers       map[string]string          `json:"headers,omitempty"`
	EgressProfile string                     `json:"egress_profile,omitempty"`
	InitialItems  []workerclient.WorkerItem  `json:"initial_items,omitempty"`
	Translation   *rssImportTranslationInput `json:"translation,omitempty"`
}

type rssBatchFeedEntry struct {
	URL         string   `json:"url"`
	Name        string   `json:"name"`
	SiteURL     string   `json:"site_url,omitempty"`
	Description string   `json:"description,omitempty"`
	Category    string   `json:"category,omitempty"`
	Tags        []string `json:"tags,omitempty"`
}

type rssBatchImportInput struct {
	Feeds        []rssBatchFeedEntry        `json:"feeds"`
	SkipExisting *bool                      `json:"skip_existing"`
	FullText     bool                       `json:"full_text"`
	ProxyMedia   *bool                      `json:"proxy_media"`
	PollMinutes  int                        `json:"poll_minutes"`
	Translation  *rssImportTranslationInput `json:"translation,omitempty"`
}

type rssBatchItemResult struct {
	URL           string            `json:"url"`
	Name          string            `json:"name"`
	Status        string            `json:"status"` // imported | skipped | error
	ItemsImported int               `json:"items_imported,omitempty"`
	SourceID      string            `json:"source_id,omitempty"`
	Slug          string            `json:"slug,omitempty"`
	FeedURLs      map[string]string `json:"feed_urls,omitempty"`
	Error         string            `json:"error,omitempty"`
}

func (s *Server) normalizeExternalFeedURL(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", fmt.Errorf("请输入有效的 RSS / Atom / JSON Feed 链接")
	}
	if !strings.Contains(raw, "://") {
		raw = "https://" + raw
	}
	u, err := url.Parse(raw)
	if err != nil {
		return "", fmt.Errorf("链接格式无效: %w", err)
	}
	scheme := strings.ToLower(u.Scheme)
	if scheme != "http" && scheme != "https" {
		return "", fmt.Errorf("仅支持 http:// 或 https:// 协议的 RSS 链接")
	}
	if u.Host == "" {
		return "", fmt.Errorf("链接缺少有效域名")
	}
	if s.isSelfLoopFeedURL(u) {
		return "", fmt.Errorf("不能导入 RSSBar 自身生成的订阅链接，以避免循环抓取")
	}
	if _, err := netutil.ValidateOutboundURL(u.String(), s.cfg.AllowPrivateNetwork); err != nil {
		return "", fmt.Errorf("不允许导入内网或受限地址: %w", err)
	}
	return u.String(), nil
}

func (s *Server) isSelfLoopFeedURL(u *url.URL) bool {
	if u == nil {
		return false
	}
	path := strings.ToLower(u.Path)
	if !strings.HasPrefix(path, "/feeds/") && !strings.HasPrefix(path, "/vfeeds/") {
		return false
	}
	targetHost := strings.ToLower(u.Host)
	targetHostname := strings.ToLower(u.Hostname())
	if s.cfg.Domain != "" && strings.EqualFold(targetHostname, s.cfg.Domain) {
		return true
	}
	if pub, err := url.Parse(s.cfg.PublicURL); err == nil && pub.Host != "" {
		if strings.EqualFold(targetHost, pub.Host) {
			return true
		}
	}
	return false
}

func mergeHeadersAndCreds(custom map[string]string, creds *db.CredentialPayload) map[string]string {
	out := make(map[string]string)
	if creds != nil {
		for k, v := range creds.Headers {
			if strings.TrimSpace(k) != "" && strings.TrimSpace(v) != "" {
				out[k] = v
			}
		}
		if strings.TrimSpace(creds.Cookies) != "" {
			out["Cookie"] = creds.Cookies
		}
	}
	for k, v := range custom {
		if strings.TrimSpace(k) != "" && strings.TrimSpace(v) != "" {
			out[k] = v
		}
	}
	return out
}

func dbItemsToWorkerItems(items []db.Item, limit int) []workerclient.WorkerItem {
	if limit <= 0 || limit > len(items) {
		limit = len(items)
	}
	out := make([]workerclient.WorkerItem, 0, limit)
	for i := 0; i < limit; i++ {
		it := items[i]
		pubStr := ""
		if !it.PublishedAt.IsZero() {
			pubStr = it.PublishedAt.UTC().Format(time.RFC3339)
		}
		out = append(out, workerclient.WorkerItem{
			GUID:          it.GUID,
			CanonicalURL:  it.CanonicalURL,
			Title:         it.Title,
			Author:        it.Author,
			Summary:       it.Summary,
			ContentHTML:   it.ContentHTML,
			ContentText:   it.ContentText,
			ImageURL:      it.ImageURL,
			EnclosureURL:  it.EnclosureURL,
			EnclosureType: it.EnclosureType,
			Categories:    it.Categories,
			PublishedAt:   pubStr,
		})
	}
	return out
}

func buildImportedRSSRecipe(feedURL, name, description, minLevel string, fullText, proxyMedia bool, headers map[string]string) string {
	if minLevel != "L1" {
		minLevel = "L0"
	}
	rec := recipe.Recipe{
		ID:          db.MakeSlug(firstNonEmpty(name, hostOf(feedURL))),
		Name:        firstNonEmpty(name, hostOf(feedURL)),
		Description: description,
		Version:     1,
		Match:       recipe.MatchSpec{URL: feedURL},
		Fetch: recipe.FetchSpec{
			MinLevel:     minLevel,
			MaxLevel:     "L1",
			PollInterval: "adaptive",
			Headers:      headers,
		},
		Extract: recipe.ExtractSpec{Strategy: "native_feed"},
		Enrich: recipe.EnrichSpec{
			FullText:   fullText,
			ProxyMedia: proxyMedia,
			MaxItems:   30,
		},
		Health: recipe.HealthSpec{
			MinItems: 1,
			AutoHeal: false, // Never overwrite an explicit imported RSS URL with HTML DOM scraping
		},
	}
	rec.Normalize()
	yml, _ := rec.ToYAML()
	return yml
}

func (s *Server) validateNativeFeedsFastWithHeaders(ctx context.Context, basePageURL string, candidates []string, headers map[string]string) (string, *ingest.L0Result) {
	if len(candidates) == 0 {
		return "", nil
	}
	baseU, _ := url.Parse(basePageURL)
	headersFor := func(candURL string) map[string]string {
		if len(headers) == 0 {
			return nil
		}
		candU, err := url.Parse(candURL)
		if err != nil || baseU == nil || !netutil.SameOrigin(baseU, candU) {
			return netutil.StripSensitiveHeadersMap(headers)
		}
		return headers
	}
	if len(candidates) == 1 {
		if res, err := s.l0.FetchNativeFeed(ctx, candidates[0], "", "", headersFor(candidates[0])); err == nil && res != nil {
			return candidates[0], res
		}
		return "", nil
	}
	limit := min(len(candidates), 3)
	vCtx, cancel := context.WithCancel(ctx)
	defer cancel()

	type feedRes struct {
		idx int
		url string
		res *ingest.L0Result
	}
	ch := make(chan feedRes, limit)
	var wg sync.WaitGroup
	for i := 0; i < limit; i++ {
		wg.Add(1)
		go func(idx int, u string) {
			defer wg.Done()
			if r, err := s.l0.FetchNativeFeed(vCtx, u, "", "", headersFor(u)); err == nil && r != nil {
				ch <- feedRes{idx: idx, url: u, res: r}
			}
		}(i, candidates[i])
	}
	go func() {
		wg.Wait()
		close(ch)
	}()

	var best *feedRes
	for fr := range ch {
		copyFR := fr
		if fr.idx == 0 && len(fr.res.Items) > 0 {
			cancel()
			return fr.url, fr.res
		}
		if best == nil || (len(best.res.Items) == 0 && len(fr.res.Items) > 0) || fr.idx < best.idx {
			best = &copyFR
		}
	}
	if best != nil {
		return best.url, best.res
	}
	return "", nil
}

// probeExternalRSS probes an external RSS / Atom / JSON Feed URL (or a site exposing official <link rel="alternate"> feeds),
// using pure Go L0 first and automatically falling back to Python Worker L1 TLS impersonation on 403/WAF/proxy.
func (s *Server) probeExternalRSS(ctx context.Context, rawURL string, customHeaders map[string]string, customProxy string) rssProbeOutcome {
	start := time.Now()
	cleanURL, err := s.normalizeExternalFeedURL(rawURL)
	if err != nil {
		return rssProbeOutcome{OK: false, Error: err.Error(), LatencyMs: time.Since(start).Milliseconds()}
	}

	creds := s.sched.ResolveCredentials(ctx, cleanURL)
	headers := mergeHeadersAndCreds(customHeaders, creds)
	proxyURL := strings.TrimSpace(customProxy)
	if proxyURL == "" && creds != nil && creds.ProxyURL != "" {
		proxyURL = creds.ProxyURL
	}

	var l0Err string
	// Step 1: Go L0 zero-overhead direct fetch & official feed auto-discovery (when no custom proxy forces worker).
	if proxyURL == "" {
		probe, pErr := s.l0.ProbeWebsiteFastWithHeaders(ctx, cleanURL, headers)
		if pErr == nil && probe != nil {
			if probe.DirectFeed != nil {
				return s.buildProbeSuccessFromL0(ctx, cleanURL, cleanURL, probe, probe.DirectFeed, start,
					fmt.Sprintf("已通过 L0 极速通道直连解析原生 %s 订阅源", strings.ToUpper(firstNonEmpty(probe.DirectFeed.FeedType, "RSS"))))
			}
			if len(probe.NativeFeeds) > 0 {
				if bestURL, bestRes := s.validateNativeFeedsFastWithHeaders(ctx, cleanURL, probe.NativeFeeds, headers); bestRes != nil {
					note := fmt.Sprintf("检测到网页官方 %s 订阅链接（共发现 %d 个候选源）",
						strings.ToUpper(firstNonEmpty(bestRes.FeedType, "RSS")), max(len(probe.DiscoveredFeeds), len(probe.NativeFeeds)))
					return s.buildProbeSuccessFromL0(ctx, cleanURL, bestURL, probe, bestRes, start, note)
				}
			}
			if probe.StatusCode >= 400 {
				l0Err = fmt.Sprintf("L0 直连返回 HTTP %d", probe.StatusCode)
			} else {
				l0Err = "该链接不是标准 RSS/Atom/JSON Feed，且网页未声明官方 RSS 链接"
			}
		} else if pErr != nil {
			l0Err = pErr.Error()
		}
	}

	// Step 2: Fallback to Python Worker L1 (curl_cffi browser TLS impersonation + cookies/proxy)
	// for Cloudflare-protected, TLS-fingerprinted, or proxy-routed third-party RSS links!
	if s.worker != nil {
		tmpRec := buildImportedRSSRecipe(cleanURL, hostOf(cleanURL), "", "L1", false, true, customHeaders)
		fetchResp, wErr := s.worker.Fetch(ctx, workerclient.FetchRequest{
			URL:         cleanURL,
			RecipeYAML:  tmpRec,
			FullText:    false,
			Credentials: creds,
			ProxyURL:    proxyURL,
		})
		if wErr == nil && fetchResp != nil && fetchResp.Status == "ok" && len(fetchResp.Items) > 0 {
			dbItems := make([]db.Item, 0, len(fetchResp.Items))
			now := time.Now().UTC()
			for idx, wi := range fetchResp.Items {
				it := wi.ToDBItem()
				if wi.PublishedAt == "" {
					it.PublishedAt = now.Add(-time.Duration(idx) * time.Second)
				}
				dbItems = append(dbItems, it)
			}
			title := hostOf(cleanURL)
			out := rssProbeOutcome{
				OK:            true,
				FeedURL:       cleanURL,
				SiteURL:       cleanURL,
				Title:         title,
				FeedType:      "rss",
				LevelUsed:     firstNonEmpty(fetchResp.LevelUsed, "L1"),
				ETag:          fetchResp.ETag,
				LastModified:  fetchResp.LastModified,
				ItemCount:     len(dbItems),
				PreviewItems:  fetchResp.Items[:min(len(fetchResp.Items), 15)],
				AllItems:      dbItems,
				SuggestedSlug: db.MakeSlug(title),
				LatencyMs:     time.Since(start).Milliseconds(),
				Notes:         []string{fmt.Sprintf("已通过 %s 浏览器指纹穿透通道解析外部 RSS 源（共 %d 篇）", firstNonEmpty(fetchResp.LevelUsed, "L1"), len(dbItems))},
			}
			out.ExistingSource = s.lookupExistingRef(ctx, cleanURL)
			return out
		}
		if wErr != nil && l0Err == "" {
			l0Err = wErr.Error()
		} else if fetchResp != nil && fetchResp.Error != "" && l0Err == "" {
			l0Err = fetchResp.Error
		}
	}

	if l0Err == "" {
		l0Err = "无法解析该 RSS 链接，请确认地址可公开访问或在「账号与安全」配置凭据/代理"
	}
	return rssProbeOutcome{
		OK:        false,
		FeedURL:   cleanURL,
		LatencyMs: time.Since(start).Milliseconds(),
		Error:     l0Err,
	}
}

func (s *Server) buildProbeSuccessFromL0(ctx context.Context, inputURL, resolvedFeedURL string, probe *ingest.L0ProbeResult, res *ingest.L0Result, start time.Time, note string) rssProbeOutcome {
	title := firstNonEmpty(res.Title, probe.Title, hostOf(resolvedFeedURL))
	desc := firstNonEmpty(res.Description, probe.Description)
	siteURL := firstNonEmpty(res.SiteURL, inputURL, resolvedFeedURL)
	feedType := firstNonEmpty(res.FeedType, "rss")

	discovered := probe.DiscoveredFeeds
	if len(discovered) == 0 && len(probe.NativeFeeds) > 0 {
		for _, u := range probe.NativeFeeds {
			discovered = append(discovered, ingest.FeedCandidate{URL: u, Type: feedType})
		}
	}

	out := rssProbeOutcome{
		OK:              true,
		FeedURL:         resolvedFeedURL,
		SiteURL:         siteURL,
		Title:           title,
		Description:     desc,
		IconURL:         res.IconURL,
		FeedType:        feedType,
		FeedVersion:     res.FeedVersion,
		LevelUsed:       "L0",
		ETag:            res.ETag,
		LastModified:    res.LastModified,
		ItemCount:       len(res.Items),
		PreviewItems:    dbItemsToWorkerItems(res.Items, 15),
		AllItems:        res.Items,
		DiscoveredFeeds: discovered,
		ExistingSource:  s.lookupExistingRef(ctx, resolvedFeedURL),
		SuggestedSlug:   db.MakeSlug(title),
		LatencyMs:       time.Since(start).Milliseconds(),
		Notes:           []string{fmt.Sprintf("%s（共 %d 篇文章）", note, len(res.Items))},
	}
	return out
}

func (s *Server) lookupExistingRef(ctx context.Context, feedURL string) *existingSourceRef {
	existing, err := s.store.FindSourceByURL(ctx, feedURL)
	if err != nil || existing == nil {
		return nil
	}
	return &existingSourceRef{
		ID:     existing.ID,
		Name:   existing.Name,
		Slug:   existing.Slug,
		RSSURL: fmt.Sprintf("%s/feeds/%s.xml", s.cfg.PublicURL, existing.Slug),
	}
}

func (s *Server) handleRSSProbe(w http.ResponseWriter, r *http.Request) {
	var in rssProbeInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	out := s.probeExternalRSS(ctx, in.URL, in.Headers, in.ProxyURL)
	if out.OK && len(out.PreviewItems) > 0 {
		cleanedPrev, removed := s.cleanWorkerItemsImages(ctx, out.PreviewItems, true)
		out.PreviewItems = cleanedPrev
		if removed > 0 {
			out.Notes = append(out.Notes, fmt.Sprintf("已自动跳过 %d 张无法加载或空白占位图片", removed))
		}
	}
	writeJSON(w, http.StatusOK, out)
}

func mergeTagsUnique(base []string, extra ...string) []string {
	seen := make(map[string]bool)
	var out []string
	for _, t := range append(base, extra...) {
		t = strings.TrimSpace(t)
		if t == "" {
			continue
		}
		k := strings.ToLower(t)
		if !seen[k] {
			seen[k] = true
			out = append(out, t)
		}
	}
	return out
}

func (s *Server) createImportedRSSSource(
	ctx context.Context,
	in rssImportInput,
	runTranslateSync bool,
) (*db.Source, int, *translate.BatchResult, string, error) {
	cleanURL, err := s.normalizeExternalFeedURL(in.URL)
	if err != nil {
		return nil, 0, nil, "", err
	}

	var items []db.Item
	levelUsed := firstNonEmpty(in.LevelUsed, "L0")
	etag, lastMod := "", ""
	name := strings.TrimSpace(in.Name)
	desc := strings.TrimSpace(in.Description)
	siteURL := strings.TrimSpace(in.SiteURL)
	iconURL := strings.TrimSpace(in.IconURL)

	if len(in.InitialItems) > 0 {
		items = make([]db.Item, 0, len(in.InitialItems))
		now := time.Now().UTC()
		for idx, wi := range in.InitialItems {
			it := wi.ToDBItem()
			if wi.PublishedAt == "" {
				it.PublishedAt = now.Add(-time.Duration(idx) * time.Second)
			}
			items = append(items, it)
		}
	} else {
		probeCtx, cancel := context.WithTimeout(ctx, 25*time.Second)
		probe := s.probeExternalRSS(probeCtx, cleanURL, in.Headers, "")
		cancel()
		if !probe.OK {
			return nil, 0, nil, "", fmt.Errorf("%s", firstNonEmpty(probe.Error, "无法解析该 RSS 链接"))
		}
		cleanURL = firstNonEmpty(probe.FeedURL, cleanURL)
		if name == "" {
			name = probe.Title
		}
		if desc == "" {
			desc = probe.Description
		}
		if siteURL == "" {
			siteURL = probe.SiteURL
		}
		if iconURL == "" {
			iconURL = probe.IconURL
		}
		levelUsed = firstNonEmpty(probe.LevelUsed, levelUsed)
		etag = probe.ETag
		lastMod = probe.LastModified
		items = probe.AllItems
	}

	if name == "" {
		name = hostOf(cleanURL)
	}
	if siteURL == "" {
		siteURL = cleanURL
	}
	proxyMedia := true
	if in.ProxyMedia != nil {
		proxyMedia = *in.ProxyMedia
	}
	pollSec := s.clampPollSec(in.PollMinutes * 60)
	minLevel := "L0"
	if levelUsed == "L1" {
		minLevel = "L1"
	}
	recipeYAML := buildImportedRSSRecipe(cleanURL, name, desc, minLevel, in.FullText, proxyMedia, in.Headers)

	src := &db.Source{
		Slug:            strings.TrimSpace(in.Slug),
		Name:            name,
		Description:     desc,
		Type:            db.SourceTypeWeb,
		URL:             cleanURL,
		SiteURL:         siteURL,
		IconURL:         iconURL,
		Tags:            mergeTagsUnique(in.Tags, "imported-rss"),
		Enabled:         true,
		CurrentLevel:    minLevel,
		RecipeYAML:      recipeYAML,
		AutoHeal:        false,
		FullText:        in.FullText,
		ProxyMedia:      proxyMedia,
		EgressProfile:   firstNonEmpty(in.EgressProfile, "direct"),
		ETag:            etag,
		LastModified:    lastMod,
		PollIntervalSec: pollSec,
		NextFetchAt:     time.Now().UTC().Add(time.Duration(pollSec) * time.Second),
	}
	if err := s.store.CreateSource(ctx, src, "rss_import"); err != nil {
		return nil, 0, nil, "", err
	}

	// Hydrate full-text on initial imported items when requested!
	if src.FullText && len(items) > 0 && s.sched != nil {
		creds := s.sched.ResolveCredentials(ctx, cleanURL)
		proxyURL := s.sched.ResolveProxyURL(src, creds)
		items = s.sched.HydrateItems(ctx, src, items, creds, proxyURL)
	}
	if len(items) > 0 {
		if s.mediaProxy != nil {
			items, _ = s.mediaProxy.CleanItemsImages(ctx, items, true)
		} else {
			items = media.CleanItemsImagesStatic(items, nil)
		}
	}

	inserted := 0
	if len(items) > 0 {
		var upErr error
		inserted, upErr = s.store.UpsertItems(ctx, src.ID, items)
		if upErr == nil {
			_ = s.store.RecordFetchResult(ctx, src.ID, minLevel, "ok", "", etag, lastMod, len(items), inserted, 0, pollSec, time.Now().UTC().Add(time.Duration(pollSec)*time.Second))
		}
	} else {
		_ = s.store.RecordFetchResult(ctx, src.ID, minLevel, "ok", "", etag, lastMod, 0, 0, 0, pollSec, time.Now().UTC().Add(time.Duration(pollSec)*time.Second))
	}

	var trResult *translate.BatchResult
	trErrMsg := ""
	if in.Translation != nil && in.Translation.Enabled {
		trBody := true
		if in.Translation.TranslateBody != nil {
			trBody = *in.Translation.TranslateBody
		}
		trCfg := &db.SourceTranslation{
			SourceID:      src.ID,
			Enabled:       true,
			TranslatorID:  strings.TrimSpace(in.Translation.TranslatorID),
			TargetLang:    firstNonEmpty(in.Translation.TargetLang, "zh-CN"),
			Mode:          db.NormalizeTranslationMode(in.Translation.Mode),
			TranslateBody: trBody,
		}
		if err := s.store.UpsertSourceTranslation(ctx, trCfg); err != nil {
			trErrMsg = err.Error()
		} else {
			wantNow := true
			if in.Translation.TranslateNow != nil {
				wantNow = *in.Translation.TranslateNow
			}
			if runTranslateSync && wantNow && inserted > 0 && s.translator != nil {
				totalLimit := in.Translation.TranslateLimit
				if totalLimit <= 0 || totalLimit > 15 {
					totalLimit = 10
				}
				syncLimit := min(totalLimit, 5)
				trCtx, trCancel := context.WithTimeout(ctx, 25*time.Second)
				res, tErr := s.translator.TranslateSourceItems(trCtx, src.ID, syncLimit, false)
				trCancel()
				if tErr != nil {
					trErrMsg = tErr.Error()
				} else {
					trResult = res
					if res != nil && res.Failed > 0 && res.Translated == 0 && len(res.Errors) > 0 {
						trErrMsg = res.Errors[0]
					}
					// Quietly finish translating the rest in the background so UI returns fast.
					if inserted > syncLimit && (res == nil || res.Failed == 0) {
						rem := min(inserted-syncLimit, totalLimit-syncLimit)
						if rem > 0 {
							sid := src.ID
							s.spawnBG(func(bgCtx context.Context) {
								tCtx, cancel := context.WithTimeout(bgCtx, 2*time.Minute)
								defer cancel()
								s.translator.TranslateNewItemsForSource(tCtx, sid, rem)
							})
						}
					}
				}
			}
		}
	}

	fresh, _ := s.store.GetSource(ctx, src.ID)
	if fresh == nil {
		fresh = src
	}
	return fresh, inserted, trResult, trErrMsg, nil
}

func (s *Server) handleRSSImport(w http.ResponseWriter, r *http.Request) {
	var in rssImportInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 4<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	src, inserted, trRes, trErrMsg, err := s.createImportedRSSSource(r.Context(), in, true)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"source":             src,
		"feed_urls":          s.feedURLsFor(src.Slug),
		"items_imported":     inserted,
		"translation":        src.Translation,
		"translation_result": trRes,
		"translation_error":  trErrMsg,
	})
}

func (s *Server) handleOPMLParse(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Content string `json:"content"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 2<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	parsed, format, err := ingest.ParseFeedImportText(in.Content)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if len(parsed) > 200 {
		parsed = parsed[:200]
	}

	// Build O(1) lookup map of existing sources to mark duplicates cleanly.
	existingList, _ := s.store.ListSources(r.Context())
	existingMap := make(map[string]db.Source, len(existingList))
	for _, src := range existingList {
		if key := normalizeURLKeyAPI(src.URL); key != "" {
			existingMap[key] = src
		}
	}

	type parsedFeedRow struct {
		Name           string `json:"name"`
		URL            string `json:"url"`
		SiteURL        string `json:"site_url,omitempty"`
		Description    string `json:"description,omitempty"`
		Category       string `json:"category,omitempty"`
		AlreadyExists  bool   `json:"already_exists"`
		ExistingSlug   string `json:"existing_slug,omitempty"`
		ExistingRSSURL string `json:"existing_rss_url,omitempty"`
		SelfLoop       bool   `json:"self_loop,omitempty"`
	}

	rows := make([]parsedFeedRow, 0, len(parsed))
	existingCount := 0
	for _, f := range parsed {
		row := parsedFeedRow{
			Name:        f.Name,
			URL:         f.URL,
			SiteURL:     f.SiteURL,
			Description: f.Description,
			Category:    f.Category,
		}
		if u, uErr := url.Parse(f.URL); uErr == nil && s.isSelfLoopFeedURL(u) {
			row.SelfLoop = true
		}
		key := normalizeURLKeyAPI(f.URL)
		if ex, ok := existingMap[key]; ok {
			row.AlreadyExists = true
			row.ExistingSlug = ex.Slug
			row.ExistingRSSURL = fmt.Sprintf("%s/feeds/%s.xml", s.cfg.PublicURL, ex.Slug)
			existingCount++
		}
		rows = append(rows, row)
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"format":         format,
		"total":          len(rows),
		"existing_count": existingCount,
		"feeds":          rows,
	})
}

func (s *Server) handleRSSBatchImport(w http.ResponseWriter, r *http.Request) {
	var in rssBatchImportInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 4<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	if len(in.Feeds) == 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "请至少选择一个要导入的 RSS 链接"})
		return
	}
	if len(in.Feeds) > 100 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "单次批量导入最多支持 100 个 RSS 链接"})
		return
	}

	skipExisting := true
	if in.SkipExisting != nil {
		skipExisting = *in.SkipExisting
	}
	proxyMedia := true
	if in.ProxyMedia != nil {
		proxyMedia = *in.ProxyMedia
	}

	// Track existing + in-flight URL keys under lock to avoid race duplicates in same batch.
	existingList, _ := s.store.ListSources(r.Context())
	var seenMu sync.Mutex
	seenURLs := make(map[string]db.Source, len(existingList)+len(in.Feeds))
	inFlight := make(map[string]bool, len(in.Feeds))
	for _, src := range existingList {
		if key := normalizeURLKeyAPI(src.URL); key != "" {
			seenURLs[key] = src
		}
	}

	results := make([]rssBatchItemResult, len(in.Feeds))
	var createdForBgTr []string
	var bgMu sync.Mutex

	sem := make(chan struct{}, 4)
	var wg sync.WaitGroup

	for i, entry := range in.Feeds {
		idx := i
		item := entry
		wg.Add(1)
		go func() {
			defer wg.Done()
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
			case <-r.Context().Done():
				results[idx] = rssBatchItemResult{URL: item.URL, Name: item.Name, Status: "error", Error: "request cancelled"}
				return
			}

			cleanURL, err := s.normalizeExternalFeedURL(item.URL)
			if err != nil {
				results[idx] = rssBatchItemResult{URL: item.URL, Name: item.Name, Status: "error", Error: err.Error()}
				return
			}
			key := normalizeURLKeyAPI(cleanURL)
			if skipExisting {
				seenMu.Lock()
				ex, exists := seenURLs[key]
				dupInBatch := inFlight[key]
				if !exists && !dupInBatch {
					inFlight[key] = true
				}
				seenMu.Unlock()
				if exists {
					results[idx] = rssBatchItemResult{
						URL:      cleanURL,
						Name:     firstNonEmpty(item.Name, ex.Name),
						Status:   "skipped",
						SourceID: ex.ID,
						Slug:     ex.Slug,
						FeedURLs: s.feedURLsFor(ex.Slug),
						Error:    "已存在相同 RSS 链接，已跳过",
					}
					return
				}
				if dupInBatch {
					results[idx] = rssBatchItemResult{
						URL:    cleanURL,
						Name:   firstNonEmpty(item.Name, hostOf(cleanURL)),
						Status: "skipped",
						Error:  "批量列表中存在重复链接，已自动去重",
					}
					return
				}
			}

			tags := append([]string{}, item.Tags...)
			if strings.TrimSpace(item.Category) != "" {
				tags = append(tags, strings.TrimSpace(item.Category))
			}

			itemCtx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
			src, inserted, _, _, impErr := s.createImportedRSSSource(itemCtx, rssImportInput{
				URL:         cleanURL,
				Name:        item.Name,
				Description: item.Description,
				SiteURL:     item.SiteURL,
				Tags:        tags,
				FullText:    in.FullText,
				ProxyMedia:  &proxyMedia,
				PollMinutes: in.PollMinutes,
				Translation: in.Translation,
			}, false)
			cancel()

			if impErr != nil {
				results[idx] = rssBatchItemResult{
					URL:    cleanURL,
					Name:   firstNonEmpty(item.Name, hostOf(cleanURL)),
					Status: "error",
					Error:  impErr.Error(),
				}
				return
			}

			seenMu.Lock()
			seenURLs[key] = *src
			if finalKey := normalizeURLKeyAPI(src.URL); finalKey != "" {
				seenURLs[finalKey] = *src
			}
			seenMu.Unlock()

			if in.Translation != nil && in.Translation.Enabled && inserted > 0 {
				wantNow := true
				if in.Translation.TranslateNow != nil {
					wantNow = *in.Translation.TranslateNow
				}
				if wantNow {
					bgMu.Lock()
					createdForBgTr = append(createdForBgTr, src.ID)
					bgMu.Unlock()
				}
			}

			results[idx] = rssBatchItemResult{
				URL:           src.URL,
				Name:          src.Name,
				Status:        "imported",
				ItemsImported: inserted,
				SourceID:      src.ID,
				Slug:          src.Slug,
				FeedURLs:      s.feedURLsFor(src.Slug),
			}
		}()
	}
	wg.Wait()

	// Kick off bounded asynchronous translation for batch-imported sources so batch response stays snappy.
	if len(createdForBgTr) > 0 && s.translator != nil {
		ids := append([]string{}, createdForBgTr...)
		s.spawnBG(func(bgCtx context.Context) {
			tCtx, cancel := context.WithTimeout(bgCtx, 3*time.Minute)
			defer cancel()
			for _, sid := range ids {
				if tCtx.Err() != nil {
					return
				}
				s.translator.TranslateNewItemsForSource(tCtx, sid, 8)
			}
		})
	}

	importedCnt, skippedCnt, failedCnt := 0, 0, 0
	for _, res := range results {
		switch res.Status {
		case "imported":
			importedCnt++
		case "skipped":
			skippedCnt++
		default:
			failedCnt++
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"total":              len(results),
		"imported":           importedCnt,
		"skipped":            skippedCnt,
		"failed":             failedCnt,
		"translation_queued": len(createdForBgTr),
		"results":            results,
		"opml_url":           fmt.Sprintf("%s/opml.xml", s.cfg.PublicURL),
	})
}

func normalizeURLKeyAPI(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return ""
	}
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" {
		return strings.ToLower(strings.TrimRight(raw, "/"))
	}
	u.Scheme = strings.ToLower(u.Scheme)
	u.Host = strings.ToLower(u.Host)
	u.Fragment = ""
	u.Path = strings.TrimRight(u.Path, "/")
	return u.String()
}
