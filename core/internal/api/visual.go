package api

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/feed"
	"github.com/forbluehourlight/RSSBar/core/internal/media"
	"github.com/forbluehourlight/RSSBar/core/internal/workerclient"
)

const (
	visualSessionMaxEntries = 12
	visualSessionMaxBytes   = 24 * 1024 * 1024 // 24MB RAM budget on 1C1G VPS
	visualSessionTTL        = 20 * time.Minute
)

type visualSession struct {
	ID           string
	URL          string
	FinalURL     string
	Title        string
	Description  string
	LevelUsed    string
	SnapshotHTML string
	RawHTML      string
	SizeBytes    int64
	CreatedAt    time.Time
}

// visualCache keeps short-lived sanitized visual snapshots & raw HTML in bounded memory
// so the sandboxed visual selector iframe and live RSS preview stay instantaneous on 1C1G VPSes.
type visualCache struct {
	mu         sync.Mutex
	entries    map[string]*visualSession
	order      []string
	totalBytes int64
}

func newVisualCache() *visualCache {
	return &visualCache{
		entries: make(map[string]*visualSession),
	}
}

func (c *visualCache) put(sess *visualSession) string {
	var raw [16]byte
	_, _ = rand.Read(raw[:])
	id := hex.EncodeToString(raw[:])
	sess.ID = id
	sess.CreatedAt = time.Now().UTC()
	sess.SizeBytes = int64(len(sess.SnapshotHTML) + len(sess.RawHTML))

	c.mu.Lock()
	defer c.mu.Unlock()
	c.pruneLocked()
	for len(c.order) >= visualSessionMaxEntries || (c.totalBytes+sess.SizeBytes > visualSessionMaxBytes && len(c.order) > 0) {
		oldest := c.order[0]
		c.order = c.order[1:]
		if old := c.entries[oldest]; old != nil {
			c.totalBytes -= old.SizeBytes
		}
		delete(c.entries, oldest)
	}
	c.entries[id] = sess
	c.order = append(c.order, id)
	c.totalBytes += sess.SizeBytes
	return id
}

func (c *visualCache) get(id string) *visualSession {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.pruneLocked()
	return c.entries[id]
}

func (c *visualCache) pruneLocked() {
	cutoff := time.Now().UTC().Add(-visualSessionTTL)
	kept := c.order[:0]
	for _, id := range c.order {
		s := c.entries[id]
		if s == nil || s.CreatedAt.Before(cutoff) {
			if s != nil {
				c.totalBytes -= s.SizeBytes
			}
			delete(c.entries, id)
			continue
		}
		kept = append(kept, id)
	}
	if c.totalBytes < 0 {
		c.totalBytes = 0
	}
	c.order = kept
}

var (
	visualImgSrcRe      = regexp.MustCompile(`(?i)(<img\b[^>]*?\bsrc\s*=\s*["'])(https?://[^"']+)(["'])`)
	hotlinkMediaDomains = []string{"qpic.cn", "qlogo.cn", "xhscdn.com", "zhimg.com", "sinaimg.cn", "36krcdn.com", "twimg.com"}
)

func shouldProxyVisualImage(imgURL string, panelHTTPS bool) bool {
	u, err := url.Parse(imgURL)
	if err != nil {
		return false
	}
	if panelHTTPS && strings.EqualFold(u.Scheme, "http") {
		return true
	}
	host := strings.ToLower(u.Hostname())
	for _, dom := range hotlinkMediaDomains {
		if host == dom || strings.HasSuffix(host, "."+dom) {
			return true
		}
	}
	return false
}

func rewriteSnapshotImages(snapshotHTML, referer string, proxy *media.Proxy, panelHTTPS bool) string {
	if proxy == nil || snapshotHTML == "" {
		return snapshotHTML
	}
	return visualImgSrcRe.ReplaceAllStringFunc(snapshotHTML, func(m string) string {
		parts := visualImgSrcRe.FindStringSubmatch(m)
		if len(parts) != 4 {
			return m
		}
		if !shouldProxyVisualImage(parts[2], panelHTTPS) {
			return m
		}
		return parts[1] + proxy.BuildProxyURL(parts[2], referer) + parts[3]
	})
}

func (s *Server) renderVisualRSSPreview(title, desc, siteURL string, items []workerclient.WorkerItem, proxyMedia bool) string {
	if len(items) == 0 {
		return ""
	}
	now := time.Now().UTC()
	dbItems := make([]db.Item, 0, len(items))
	for idx, wi := range items {
		it := wi.ToDBItem()
		if wi.PublishedAt == "" {
			it.PublishedAt = now.Add(-time.Duration(idx) * time.Second)
		}
		dbItems = append(dbItems, it)
	}
	slug := db.MakeSlug(firstNonEmpty(title, hostOf(siteURL), "custom-feed"))
	meta := feed.Meta{
		Title:       firstNonEmpty(title, hostOf(siteURL), "Custom RSS"),
		Description: desc,
		SiteURL:     siteURL,
		FeedURL:     fmt.Sprintf("%s/feeds/%s.xml", s.cfg.PublicURL, slug),
		ProxyMedia:  proxyMedia,
	}
	xmlBytes, err := feed.RenderRSS2(meta, dbItems, s.mediaProxy)
	if err != nil {
		return ""
	}
	return string(xmlBytes)
}

type visualSnapshotInput struct {
	URL         string `json:"url"`
	MinLevel    string `json:"min_level"`
	AutoSuggest *bool  `json:"auto_suggest"`
}

func (s *Server) handleVisualSnapshot(w http.ResponseWriter, r *http.Request) {
	if s.worker == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "Python extraction worker is unavailable"})
		return
	}
	var in visualSnapshotInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	in.URL = strings.TrimSpace(in.URL)
	if in.URL == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "url is required"})
		return
	}
	if !strings.Contains(in.URL, "://") {
		in.URL = "https://" + in.URL
	}
	autoSuggest := true
	if in.AutoSuggest != nil {
		autoSuggest = *in.AutoSuggest
	}

	creds := s.sched.ResolveCredentials(r.Context(), in.URL)
	proxyURL := s.cfg.DefaultProxy
	if creds != nil && creds.ProxyURL != "" {
		proxyURL = creds.ProxyURL
	}

	wResp, err := s.worker.VisualSnapshot(r.Context(), workerclient.VisualSnapshotRequest{
		URL:         in.URL,
		MinLevel:    firstNonEmpty(in.MinLevel, "L1"),
		Credentials: creds,
		ProxyURL:    proxyURL,
		AutoSuggest: autoSuggest,
	})
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": err.Error()})
		return
	}
	if !wResp.OK {
		writeJSON(w, http.StatusOK, map[string]any{
			"ok":          false,
			"url":         firstNonEmpty(wResp.URL, in.URL),
			"final_url":   wResp.FinalURL,
			"status_code": wResp.StatusCode,
			"level_used":  wResp.LevelUsed,
			"error":       firstNonEmpty(wResp.Error, "failed to load page snapshot"),
			"latency_ms":  wResp.LatencyMs,
		})
		return
	}

	finalURL := firstNonEmpty(wResp.FinalURL, in.URL)
	snapHTML := rewriteSnapshotImages(wResp.SnapshotHTML, finalURL, s.mediaProxy, s.isHTTPSRequest(r) || s.cfg.PanelHTTPSOnly)
	sessionID := s.visuals.put(&visualSession{
		URL:          firstNonEmpty(wResp.URL, in.URL),
		FinalURL:     finalURL,
		Title:        wResp.Title,
		Description:  wResp.Description,
		LevelUsed:    firstNonEmpty(wResp.LevelUsed, "L1"),
		SnapshotHTML: snapHTML,
		RawHTML:      wResp.RawHTML,
	})

	suggestedRSS := ""
	if len(wResp.SuggestedItems) > 0 {
		cleanedSug, sugRemoved := s.cleanWorkerItemsImages(r.Context(), wResp.SuggestedItems, true)
		wResp.SuggestedItems = cleanedSug
		if sugRemoved > 0 {
			anyLeft := false
			for _, it := range wResp.SuggestedItems {
				if it.ImageURL != "" {
					anyLeft = true
					break
				}
			}
			if !anyLeft {
				delete(wResp.SuggestedFields, "image")
				if yml, changed := stripImageRuleFromRecipeYAML(wResp.SuggestedRecipeYAML); changed {
					wResp.SuggestedRecipeYAML = yml
				}
				wResp.Warnings = append(wResp.Warnings, "检测到页面封面图为空白占位图或无法加载，已自动取消图片抓取。")
			}
		}
		suggestedRSS = s.renderVisualRSSPreview(wResp.Title, wResp.Description, finalURL, wResp.SuggestedItems, true)
	}

	exp := time.Now().UTC().Add(visualSessionTTL).Unix()
	expStr := strconv.FormatInt(exp, 10)
	frameSig := s.vault.SignToken("visual-frame|" + sessionID + "|" + expStr)

	writeJSON(w, http.StatusOK, map[string]any{
		"ok":                      true,
		"session_id":              sessionID,
		"frame_url":               fmt.Sprintf("/api/v1/visual/frame/%s?exp=%s&sig=%s", sessionID, expStr, frameSig),
		"url":                     firstNonEmpty(wResp.URL, in.URL),
		"final_url":               finalURL,
		"title":                   wResp.Title,
		"description":             wResp.Description,
		"level_used":              firstNonEmpty(wResp.LevelUsed, "L1"),
		"suggested_item_selector": wResp.SuggestedItemSelector,
		"suggested_fields":        wResp.SuggestedFields,
		"suggested_items":         wResp.SuggestedItems,
		"suggested_recipe_yaml":   wResp.SuggestedRecipeYAML,
		"suggested_rss_xml":       suggestedRSS,
		"warnings":                wResp.Warnings,
		"latency_ms":              wResp.LatencyMs,
	})
}

func (s *Server) handleVisualFrame(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.PathValue("id"))
	expStr := strings.TrimSpace(r.URL.Query().Get("exp"))
	sig := strings.TrimSpace(r.URL.Query().Get("sig"))
	expUnix, expErr := strconv.ParseInt(expStr, 10, 64)
	if id == "" || expErr != nil || time.Now().UTC().Unix() > expUnix || !s.vault.VerifyToken("visual-frame|"+id+"|"+expStr, sig) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.WriteHeader(http.StatusForbidden)
		_, _ = w.Write([]byte(`<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:-apple-system,sans-serif;padding:32px;color:#475569;text-align:center}</style></head><body><h3>画布访问票据无效或已过期</h3><p>请点击顶部「重新加载」重新签发可视化快照。</p></body></html>`))
		return
	}

	sess := s.visuals.get(id)
	if sess == nil {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.WriteHeader(http.StatusNotFound)
		_, _ = w.Write([]byte(`<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:-apple-system,sans-serif;padding:32px;color:#475569;text-align:center}</style></head><body><h3>可视化快照已过期</h3><p>请点击顶部「重新加载」刷新网页画布。</p></body></html>`))
		return
	}

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate")
	w.Header().Set("Pragma", "no-cache")
	w.Header().Set("X-Frame-Options", "SAMEORIGIN")
	w.Header().Set("Referrer-Policy", "no-referrer")
	// Strict script-free CSP: target-site JavaScript is strictly forbidden at browser level,
	// while CSS stylesheets, fonts, and images render faithfully inside the visual canvas.
	w.Header().Set(
		"Content-Security-Policy",
		"default-src 'none'; script-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'; style-src 'unsafe-inline' https: http:; img-src 'self' data: https: http: blob:; font-src 'self' data: https: http:; media-src 'self' https: http:; frame-ancestors 'self'",
	)
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(sess.SnapshotHTML))
}

type visualPreviewInput struct {
	SessionID    string                       `json:"session_id"`
	URL          string                       `json:"url"`
	Name         string                       `json:"name"`
	Description  string                       `json:"description"`
	ItemSelector string                       `json:"item_selector"`
	Fields       map[string]map[string]string `json:"fields"`
	FullText     bool                         `json:"full_text"`
	ProxyMedia   *bool                        `json:"proxy_media"`
	MaxItems     int                          `json:"max_items"`
}

func (s *Server) handleVisualPreview(w http.ResponseWriter, r *http.Request) {
	if s.worker == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "Python extraction worker is unavailable"})
		return
	}
	var in visualPreviewInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	if strings.TrimSpace(in.ItemSelector) == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "item_selector is required"})
		return
	}

	var rawHTML, finalURL, levelUsed, targetURL, fallbackTitle, fallbackDesc string
	if sess := s.visuals.get(strings.TrimSpace(in.SessionID)); sess != nil {
		rawHTML = sess.RawHTML
		finalURL = sess.FinalURL
		levelUsed = sess.LevelUsed
		targetURL = sess.URL
		fallbackTitle = sess.Title
		fallbackDesc = sess.Description
	}
	if strings.TrimSpace(in.URL) != "" {
		targetURL = strings.TrimSpace(in.URL)
	}
	if targetURL == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "url or valid session_id is required"})
		return
	}
	if !strings.Contains(targetURL, "://") {
		targetURL = "https://" + targetURL
	}

	proxyMedia := true
	if in.ProxyMedia != nil {
		proxyMedia = *in.ProxyMedia
	}

	creds := s.sched.ResolveCredentials(r.Context(), targetURL)
	proxyURL := s.cfg.DefaultProxy
	if creds != nil && creds.ProxyURL != "" {
		proxyURL = creds.ProxyURL
	}

	name := firstNonEmpty(in.Name, fallbackTitle, hostOf(targetURL))
	desc := firstNonEmpty(in.Description, fallbackDesc)

	wResp, err := s.worker.VisualExtract(r.Context(), workerclient.VisualExtractRequest{
		URL:          targetURL,
		FinalURL:     firstNonEmpty(finalURL, targetURL),
		RawHTML:      rawHTML,
		Name:         name,
		Description:  desc,
		LevelUsed:    firstNonEmpty(levelUsed, "L1"),
		ItemSelector: strings.TrimSpace(in.ItemSelector),
		Fields:       in.Fields,
		FullText:     in.FullText,
		ProxyMedia:   proxyMedia,
		MaxItems:     in.MaxItems,
		Credentials:  creds,
		ProxyURL:     proxyURL,
	})
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": err.Error()})
		return
	}
	if !wResp.OK {
		writeJSON(w, http.StatusOK, map[string]any{
			"ok":    false,
			"error": firstNonEmpty(wResp.Error, "extraction failed"),
		})
		return
	}

	cleanedItems, imgRemoved := s.cleanWorkerItemsImages(r.Context(), wResp.Items, true)
	wResp.Items = cleanedItems
	if imgRemoved > 0 {
		anyLeft := false
		for _, it := range wResp.Items {
			if it.ImageURL != "" {
				anyLeft = true
				break
			}
		}
		if !anyLeft {
			if yml, changed := stripImageRuleFromRecipeYAML(wResp.RecipeYAML); changed {
				wResp.RecipeYAML = yml
			}
			wResp.Warnings = append(wResp.Warnings, "检测到所选图片为空白占位图或无法加载，已自动跳过并取消图片抓取，避免阅读器出现空白图片。")
		} else {
			wResp.Warnings = append(wResp.Warnings, fmt.Sprintf("已自动跳过 %d 张无法加载或空白占位图片，保留可正常显示的图片。", imgRemoved))
		}
	}

	rssXML := s.renderVisualRSSPreview(name, desc, firstNonEmpty(finalURL, targetURL), wResp.Items, proxyMedia)
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":          true,
		"items":       wResp.Items,
		"recipe_yaml": wResp.RecipeYAML,
		"rss_xml":     rssXML,
		"warnings":    wResp.Warnings,
		"level_used":  firstNonEmpty(levelUsed, "L1"),
		"latency_ms":  wResp.LatencyMs,
	})
}
