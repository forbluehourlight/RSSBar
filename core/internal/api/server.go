package api

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"net/url"
	"runtime"
	"runtime/debug"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/config"
	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/feed"
	"github.com/forbluehourlight/RSSBar/core/internal/ingest"
	"github.com/forbluehourlight/RSSBar/core/internal/media"
	"github.com/forbluehourlight/RSSBar/core/internal/plugin"
	"github.com/forbluehourlight/RSSBar/core/internal/recipe"
	"github.com/forbluehourlight/RSSBar/core/internal/scheduler"
	"github.com/forbluehourlight/RSSBar/core/internal/translate"
	"github.com/forbluehourlight/RSSBar/core/internal/workerclient"
)

// Server wires all public feed endpoints, Push Ingest API, Media Proxy, Admin REST API, and Web UI.
type Server struct {
	cfg        config.Config
	store      *db.Store
	vault      *crypto.Vault
	mediaProxy *media.Proxy
	l0         *ingest.L0Fetcher
	smtpSrv    *ingest.NewsletterServer
	worker     *workerclient.Client
	sched      *scheduler.Scheduler
	plugins    *plugin.Manager
	uiFS       fs.FS
	visuals    *visualCache
	translator *translate.Service
	startedAt  time.Time
	bgCtx      context.Context
	bgCancel   context.CancelFunc
	bgWG       sync.WaitGroup
}

func NewServer(
	cfg config.Config,
	store *db.Store,
	vault *crypto.Vault,
	mediaProxy *media.Proxy,
	l0 *ingest.L0Fetcher,
	smtpSrv *ingest.NewsletterServer,
	worker *workerclient.Client,
	sched *scheduler.Scheduler,
	plugins *plugin.Manager,
	uiFS fs.FS,
) *Server {
	trSvc := translate.New(store, vault)
	trSvc.SetAllowPrivateNet(cfg.AllowPrivateNetwork)
	bgCtx, bgCancel := context.WithCancel(context.Background())
	if sched != nil && mediaProxy != nil {
		sched.SetMediaProxy(mediaProxy)
	}
	return &Server{
		cfg:        cfg,
		store:      store,
		vault:      vault,
		mediaProxy: mediaProxy,
		l0:         l0,
		smtpSrv:    smtpSrv,
		worker:     worker,
		sched:      sched,
		plugins:    plugins,
		uiFS:       uiFS,
		visuals:    newVisualCache(),
		translator: trSvc,
		startedAt:  time.Now().UTC(),
		bgCtx:      bgCtx,
		bgCancel:   bgCancel,
	}
}

func (s *Server) cleanWorkerItemsImages(ctx context.Context, items []workerclient.WorkerItem, liveProbe bool) ([]workerclient.WorkerItem, int) {
	if len(items) == 0 {
		return items, 0
	}
	dbItems := make([]db.Item, len(items))
	for i, wi := range items {
		dbItems[i] = wi.ToDBItem()
	}
	var cleaned []db.Item
	var removed int
	if s.mediaProxy != nil {
		cleaned, removed = s.mediaProxy.CleanItemsImages(ctx, dbItems, liveProbe)
	} else {
		cleaned = media.CleanItemsImagesStatic(dbItems, nil)
	}
	out := make([]workerclient.WorkerItem, len(items))
	for i, wi := range items {
		wi.ImageURL = cleaned[i].ImageURL
		wi.EnclosureURL = cleaned[i].EnclosureURL
		wi.EnclosureType = cleaned[i].EnclosureType
		wi.ContentHTML = cleaned[i].ContentHTML
		wi.Summary = cleaned[i].Summary
		out[i] = wi
	}
	return out, removed
}

func stripImageRuleFromRecipeYAML(rawYAML string) (string, bool) {
	if strings.TrimSpace(rawYAML) == "" {
		return rawYAML, false
	}
	rec, err := recipe.ParseYAML(rawYAML)
	if err != nil || rec == nil || rec.Extract.Fields == nil {
		return rawYAML, false
	}
	if _, hasImg := rec.Extract.Fields["image"]; !hasImg {
		return rawYAML, false
	}
	delete(rec.Extract.Fields, "image")
	if rec.Extract.Fingerprints != nil {
		delete(rec.Extract.Fingerprints, "image")
	}
	if yml, err := rec.ToYAML(); err == nil && yml != "" {
		return yml, true
	}
	return rawYAML, false
}

// Wait cancels and drains server-owned background goroutines before DB shutdown.
func (s *Server) Wait() {
	if s == nil {
		return
	}
	s.bgCancel()
	s.bgWG.Wait()
}

func (s *Server) spawnBG(fn func(ctx context.Context)) {
	if s == nil {
		return
	}
	s.bgWG.Add(1)
	go func() {
		defer s.bgWG.Done()
		defer func() {
			if rec := recover(); rec != nil {
				log.Printf("[api][PANIC] background task: %v\n%s", rec, debug.Stack())
			}
		}()
		fn(s.bgCtx)
	}()
}

// Handler builds the HTTP router using Go 1.22+ ServeMux pattern matching.
func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()

	// --- Public Feed & Utility Endpoints (no admin token required so any RSS reader works) ---
	mux.HandleFunc("GET /health", s.handleHealth)
	mux.HandleFunc("GET /feeds/{slug}", s.handleFeedDelivery)
	mux.HandleFunc("GET /vfeeds/{slug}", s.handleVirtualFeedDelivery)
	mux.Handle("/media/", s.mediaProxy)

	// --- Authenticated OPML Export (contains private newsletter & BYOC slugs) ---
	mux.HandleFunc("GET /opml.xml", s.panelHTTPSFunc(s.requireAdmin(s.handleOPML)))

	// --- Push Ingest Endpoint (HTTPS-only when enabled; authenticated by per-source push_token OR admin token) ---
	mux.HandleFunc("POST /api/v1/ingest/{id}", s.panelHTTPSFunc(s.handlePushIngest))

	// --- Admin REST API (HTTPS-only when enabled + protected by Bearer token if RSSBAR_ADMIN_TOKEN is set) ---
	mux.HandleFunc("GET /api/v1/stats", s.panelHTTPSFunc(s.requireAdmin(s.handleStats)))
	mux.HandleFunc("GET /api/v1/presets", s.panelHTTPSFunc(s.requireAdmin(s.handleListPresets)))
	mux.HandleFunc("GET /api/v1/search", s.panelHTTPSFunc(s.requireAdmin(s.handleSearch)))
	mux.HandleFunc("GET /api/v1/logs", s.panelHTTPSFunc(s.requireAdmin(s.handleLogs)))

	// One-click Discovery (URL -> L0 Probe -> Worker L1/L2 -> Deterministic / Optional AI Recipe Synthesis)
	mux.HandleFunc("POST /api/v1/discover", s.panelHTTPSFunc(s.requireAdmin(s.handleDiscover)))

	// Sources CRUD & Operations
	mux.HandleFunc("GET /api/v1/sources", s.panelHTTPSFunc(s.requireAdmin(s.handleListSources)))
	mux.HandleFunc("POST /api/v1/sources", s.panelHTTPSFunc(s.requireAdmin(s.handleCreateSource)))
	mux.HandleFunc("POST /api/v1/sources/newsletter", s.panelHTTPSFunc(s.requireAdmin(s.handleCreateNewsletter)))
	mux.HandleFunc("POST /api/v1/sources/push", s.panelHTTPSFunc(s.requireAdmin(s.handleCreatePushSource)))
	mux.HandleFunc("GET /api/v1/sources/{id}", s.panelHTTPSFunc(s.requireAdmin(s.handleGetSource)))
	mux.HandleFunc("PUT /api/v1/sources/{id}", s.panelHTTPSFunc(s.requireAdmin(s.handleUpdateSource)))
	mux.HandleFunc("DELETE /api/v1/sources/{id}", s.panelHTTPSFunc(s.requireAdmin(s.handleDeleteSource)))
	mux.HandleFunc("GET /api/v1/sources/{id}/items", s.panelHTTPSFunc(s.requireAdmin(s.handleSourceItems)))
	mux.HandleFunc("POST /api/v1/sources/{id}/fetch", s.panelHTTPSFunc(s.requireAdmin(s.handleTriggerFetch)))
	mux.HandleFunc("POST /api/v1/sources/{id}/heal", s.panelHTTPSFunc(s.requireAdmin(s.handleTriggerHeal)))
	mux.HandleFunc("GET /api/v1/sources/{id}/recipes", s.panelHTTPSFunc(s.requireAdmin(s.handleListRecipeVersions)))
	mux.HandleFunc("PUT /api/v1/sources/{id}/recipe", s.panelHTTPSFunc(s.requireAdmin(s.handleUpdateRecipe)))
	mux.HandleFunc("POST /api/v1/sources/{id}/recipes/{version}/rollback", s.panelHTTPSFunc(s.requireAdmin(s.handleRollbackRecipe)))
	mux.HandleFunc("POST /api/v1/sources/{id}/test-email", s.panelHTTPSFunc(s.requireAdmin(s.handleTestNewsletterEmail)))

	// Virtual Feeds CRUD
	mux.HandleFunc("GET /api/v1/vfeeds", s.panelHTTPSFunc(s.requireAdmin(s.handleListVirtualFeeds)))
	mux.HandleFunc("POST /api/v1/vfeeds", s.panelHTTPSFunc(s.requireAdmin(s.handleCreateVirtualFeed)))
	mux.HandleFunc("DELETE /api/v1/vfeeds/{id}", s.panelHTTPSFunc(s.requireAdmin(s.handleDeleteVirtualFeed)))

	// Encrypted BYOC Credential Vault
	mux.HandleFunc("GET /api/v1/credentials", s.panelHTTPSFunc(s.requireAdmin(s.handleListCredentials)))
	mux.HandleFunc("POST /api/v1/credentials", s.panelHTTPSFunc(s.requireAdmin(s.handleUpsertCredential)))
	mux.HandleFunc("DELETE /api/v1/credentials/{id}", s.panelHTTPSFunc(s.requireAdmin(s.handleDeleteCredential)))

	// Walled-Garden & Federated Social Platform Endpoints (X / Xiaohongshu / Zhihu / WeChat MP / Bluesky)
	mux.HandleFunc("GET /api/v1/social/status", s.panelHTTPSFunc(s.requireAdmin(s.handleSocialStatus)))
	mux.HandleFunc("POST /api/v1/social/wechat/search", s.panelHTTPSFunc(s.requireAdmin(s.handleWeChatSearch)))

	// Visual Custom Subscription Studio (Sandboxed Website Canvas + Live Selector Extraction & RSS 2.0 Preview)
	mux.HandleFunc("POST /api/v1/visual/snapshot", s.panelHTTPSFunc(s.requireAdmin(s.handleVisualSnapshot)))
	mux.HandleFunc("GET /api/v1/visual/frame/{id}", s.panelHTTPSFunc(s.handleVisualFrame))
	mux.HandleFunc("POST /api/v1/visual/preview", s.panelHTTPSFunc(s.requireAdmin(s.handleVisualPreview)))

	// External RSS / Atom / JSON Feed & OPML Import + Processing Pipeline
	mux.HandleFunc("POST /api/v1/rss/probe", s.panelHTTPSFunc(s.requireAdmin(s.handleRSSProbe)))
	mux.HandleFunc("POST /api/v1/rss/import", s.panelHTTPSFunc(s.requireAdmin(s.handleRSSImport)))
	mux.HandleFunc("POST /api/v1/rss/opml/parse", s.panelHTTPSFunc(s.requireAdmin(s.handleOPMLParse)))
	mux.HandleFunc("POST /api/v1/rss/import/batch", s.panelHTTPSFunc(s.requireAdmin(s.handleRSSBatchImport)))

	// RSS Translation Engine (LLM / DeepL / Google / Azure Providers + Per-Source Bilingual / Translated-Only Control)
	mux.HandleFunc("GET /api/v1/translators", s.panelHTTPSFunc(s.requireAdmin(s.handleListTranslators)))
	mux.HandleFunc("POST /api/v1/translators", s.panelHTTPSFunc(s.requireAdmin(s.handleUpsertTranslator)))
	mux.HandleFunc("POST /api/v1/translators/test", s.panelHTTPSFunc(s.requireAdmin(s.handleTestTranslator)))
	mux.HandleFunc("POST /api/v1/translators/{id}/default", s.panelHTTPSFunc(s.requireAdmin(s.handleSetDefaultTranslator)))
	mux.HandleFunc("DELETE /api/v1/translators/{id}", s.panelHTTPSFunc(s.requireAdmin(s.handleDeleteTranslator)))
	mux.HandleFunc("PUT /api/v1/sources/{id}/translation", s.panelHTTPSFunc(s.requireAdmin(s.handleUpdateSourceTranslation)))
	mux.HandleFunc("POST /api/v1/sources/{id}/translate", s.panelHTTPSFunc(s.requireAdmin(s.handleTriggerSourceTranslate)))

	// Embedded Web Dashboard UI (HTTPS-only + strict CSP + automatic SHA-256 cache busting)
	if s.uiFS != nil {
		mux.Handle("/", s.requirePanelHTTPS(withPanelCSP(s.uiHandler())))
	}

	return s.withSecurityAndCORS(mux)
}

func (s *Server) isHTTPSRequest(r *http.Request) bool {
	if r.TLS != nil {
		return true
	}
	proto := strings.TrimSpace(r.Header.Get("X-Forwarded-Proto"))
	if idx := strings.IndexByte(proto, ','); idx >= 0 {
		proto = strings.TrimSpace(proto[:idx])
	}
	isFwdHTTPS := strings.EqualFold(proto, "https")
	if s.cfg.ProxySecret != "" {
		got := r.Header.Get("X-RSSBar-Proxy-Secret")
		return isFwdHTTPS && subtle.ConstantTimeCompare([]byte(got), []byte(s.cfg.ProxySecret)) == 1
	}
	// When PanelHTTPSOnly is enforced without a ProxySecret, refuse spoofable X-Forwarded-Proto headers.
	if s.cfg.PanelHTTPSOnly {
		return false
	}
	return s.cfg.TrustProxy && isFwdHTTPS
}

func (s *Server) isAllowedPanelHost(r *http.Request) bool {
	if s.cfg.Domain == "" {
		return true
	}
	host := strings.TrimSpace(r.Host)
	if h, _, err := net.SplitHostPort(host); err == nil {
		host = h
	}
	return strings.EqualFold(strings.Trim(host, "."), s.cfg.Domain)
}

func (s *Server) httpsTargetURL() string {
	if strings.HasPrefix(strings.ToLower(s.cfg.PublicURL), "https://") {
		return s.cfg.PublicURL
	}
	if s.cfg.Domain != "" {
		return "https://" + s.cfg.Domain
	}
	return s.cfg.PublicURL
}

func (s *Server) requirePanelHTTPS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !s.cfg.PanelHTTPSOnly {
			next.ServeHTTP(w, r)
			return
		}
		if !s.isHTTPSRequest(r) {
			w.Header().Set("Upgrade", "TLS/1.2, HTTP/1.1")
			w.Header().Set("Connection", "Upgrade")
			w.Header().Set("Cache-Control", "no-store")
			target := s.httpsTargetURL()
			if strings.HasPrefix(r.URL.Path, "/api/") {
				writeJSON(w, http.StatusUpgradeRequired, map[string]string{
					"error":     "HTTPS is required to connect to the RSSBar panel and API",
					"https_url": target,
				})
				return
			}
			w.Header().Set("Content-Type", "text/plain; charset=utf-8")
			w.WriteHeader(http.StatusUpgradeRequired)
			_, _ = fmt.Fprintf(w, "426 Upgrade Required: RSSBar panel only accepts HTTPS connections.\nPlease connect via: %s\n", target)
			return
		}
		if !s.isAllowedPanelHost(r) {
			w.Header().Set("Cache-Control", "no-store")
			writeJSON(w, http.StatusForbidden, map[string]string{
				"error": "forbidden host: access RSSBar panel only via configured HTTPS domain",
			})
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) panelHTTPSFunc(next http.HandlerFunc) http.HandlerFunc {
	h := s.requirePanelHTTPS(next)
	return h.ServeHTTP
}

func (s *Server) uiHandler() http.Handler {
	fileServer := http.FileServer(http.FS(s.uiFS))

	readAsset := func(name string) ([]byte, string) {
		b, err := fs.ReadFile(s.uiFS, name)
		if err != nil {
			return nil, ""
		}
		sum := sha256.Sum256(b)
		return b, hex.EncodeToString(sum[:5])
	}

	cssBytes, cssVer := readAsset("style.css")
	jsBytes, jsVer := readAsset("app.js")
	rawIndex, _ := fs.ReadFile(s.uiFS, "index.html")
	var stampedIndex []byte
	if len(rawIndex) > 0 {
		htmlStr := string(rawIndex)
		if cssVer != "" {
			htmlStr = strings.ReplaceAll(htmlStr, `href="/style.css"`, `href="/style.css?v=`+cssVer+`"`)
		}
		if jsVer != "" {
			htmlStr = strings.ReplaceAll(htmlStr, `src="/app.js"`, `src="/app.js?v=`+jsVer+`"`)
		}
		stampedIndex = []byte(htmlStr)
	}

	serveVersioned := func(w http.ResponseWriter, r *http.Request, body []byte, ver, contentType string) {
		etag := `"` + ver + `"`
		w.Header().Set("Content-Type", contentType)
		w.Header().Set("ETag", etag)
		if r.URL.Query().Get("v") == ver {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "no-cache, must-revalidate")
		}
		if r.Header.Get("If-None-Match") == etag {
			w.WriteHeader(http.StatusNotModified)
			return
		}
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(body)
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/", "/index.html":
			if len(stampedIndex) > 0 {
				w.Header().Set("Content-Type", "text/html; charset=utf-8")
				w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate")
				w.Header().Set("Pragma", "no-cache")
				w.WriteHeader(http.StatusOK)
				_, _ = w.Write(stampedIndex)
				return
			}
		case "/style.css":
			if len(cssBytes) > 0 {
				serveVersioned(w, r, cssBytes, cssVer, "text/css; charset=utf-8")
				return
			}
		case "/app.js":
			if len(jsBytes) > 0 {
				serveVersioned(w, r, jsBytes, jsVer, "application/javascript; charset=utf-8")
				return
			}
		}
		if strings.HasPrefix(r.URL.Path, "/assets/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "no-cache")
		}
		fileServer.ServeHTTP(w, r)
	})
}

func withPanelCSP(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set(
			"Content-Security-Policy",
			"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' https:; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
		)
		next.ServeHTTP(w, r)
	})
}

func (s *Server) withSecurityAndCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		if strings.HasPrefix(r.URL.Path, "/api/v1/visual/frame/") {
			w.Header().Set("X-Frame-Options", "SAMEORIGIN")
		} else {
			w.Header().Set("X-Frame-Options", "DENY")
		}
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("Permissions-Policy", "geolocation=(), microphone=(), camera=(), payment=()")
		if s.isHTTPSRequest(r) {
			w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload")
		}

		isPublicRead := strings.HasPrefix(r.URL.Path, "/feeds/") ||
			strings.HasPrefix(r.URL.Path, "/vfeeds/") ||
			strings.HasPrefix(r.URL.Path, "/media/") ||
			r.URL.Path == "/health"

		if isPublicRead {
			w.Header().Set("Access-Control-Allow-Origin", "*")
		} else if origin := strings.TrimSpace(r.Header.Get("Origin")); origin != "" {
			allowed := strings.HasPrefix(origin, "chrome-extension://") ||
				strings.HasPrefix(origin, "moz-extension://") ||
				strings.HasPrefix(origin, "safari-web-extension://")
			if !allowed && s.cfg.Domain != "" && strings.EqualFold(origin, "https://"+s.cfg.Domain) {
				allowed = true
			}
			if !allowed && !s.cfg.PanelHTTPSOnly {
				if ou, err := url.Parse(origin); err == nil {
					oh := strings.ToLower(ou.Hostname())
					if oh == "localhost" || oh == "127.0.0.1" || oh == "::1" {
						allowed = true
					}
				}
			}
			if allowed {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				w.Header().Set("Vary", "Origin")
			}
		}

		w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		if r.Method == http.MethodOptions {
			if s.cfg.PanelHTTPSOnly && !isPublicRead && !s.isHTTPSRequest(r) {
				w.Header().Set("Upgrade", "TLS/1.2, HTTP/1.1")
				w.WriteHeader(http.StatusUpgradeRequired)
				return
			}
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) requireAdmin(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if s.cfg.AdminToken == "" {
			next(w, r)
			return
		}
		token := extractBearer(r)
		if subtle.ConstantTimeCompare([]byte(token), []byte(s.cfg.AdminToken)) != 1 {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized: valid admin Bearer token required"})
			return
		}
		next(w, r)
	}
}

func extractBearer(r *http.Request) string {
	auth := r.Header.Get("Authorization")
	if strings.HasPrefix(strings.ToLower(auth), "bearer ") {
		return strings.TrimSpace(auth[7:])
	}
	if q := r.URL.Query().Get("token"); q != "" {
		return q
	}
	return ""
}

// --- Public Handlers ---

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	var m runtime.MemStats
	runtime.ReadMemStats(&m)

	resp := map[string]any{
		"status":           "ok",
		"service":          "rssbar-core",
		"uptime_seconds":   int64(time.Since(s.startedAt).Seconds()),
		"go_alloc_mb":      float64(m.Alloc) / (1024 * 1024),
		"domain":           s.cfg.Domain,
		"public_url":       s.cfg.PublicURL,
		"panel_https_only": s.cfg.PanelHTTPSOnly,
		"smtp_enabled":     s.cfg.SMTPEnabled,
		"smtp_domain":      s.cfg.SMTPDomain,
		"auth_required":    s.cfg.AdminToken != "",
		"plugins":          s.plugins.List(),
	}
	if s.worker != nil {
		ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
		defer cancel()
		if wh, err := s.worker.Health(ctx); err == nil {
			resp["worker"] = wh
		} else {
			resp["worker"] = map[string]any{"status": "unreachable", "error": err.Error()}
		}
	}
	writeJSON(w, http.StatusOK, resp)
}

func (s *Server) handleFeedDelivery(w http.ResponseWriter, r *http.Request) {
	slugParam := r.PathValue("slug")
	slug, format := splitSlugFormat(slugParam)

	src, err := s.store.GetSourceLight(r.Context(), slug)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	if src == nil {
		http.Error(w, "feed not found", http.StatusNotFound)
		return
	}

	limit := parseIntQuery(r, "limit", 50)
	items, err := s.store.ListItemsBySource(r.Context(), src.ID, limit)
	if err != nil {
		http.Error(w, "failed to load feed items", http.StatusInternalServerError)
		return
	}
	trSig := ""
	rawBypass := r.URL.Query().Get("raw") == "1"
	if !rawBypass && src.Translation != nil && src.Translation.Enabled {
		items, trSig = s.store.ApplyTranslations(r.Context(), items, map[string]*db.SourceTranslation{src.ID: src.Translation})
	} else if rawBypass {
		trSig = "raw=1"
	}

	ext := formatToExt(format)
	meta := feed.Meta{
		Title:       src.Name,
		Description: src.Description,
		SiteURL:     src.SiteURL,
		FeedURL:     fmt.Sprintf("%s/feeds/%s.%s", s.cfg.PublicURL, src.Slug, ext),
		IconURL:     src.IconURL,
		ProxyMedia:  src.ProxyMedia,
	}
	s.writeFormattedFeed(w, r, meta, items, format, trSig)
}

func (s *Server) handleVirtualFeedDelivery(w http.ResponseWriter, r *http.Request) {
	slugParam := r.PathValue("slug")
	slug, format := splitSlugFormat(slugParam)

	vf, err := s.store.GetVirtualFeed(r.Context(), slug)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	if vf == nil {
		http.Error(w, "virtual feed not found", http.StatusNotFound)
		return
	}
	items, err := s.store.ListItemsForVirtualFeed(r.Context(), vf)
	if err != nil {
		http.Error(w, "failed to query virtual feed", http.StatusInternalServerError)
		return
	}
	trSig := ""
	rawBypass := r.URL.Query().Get("raw") == "1"
	if !rawBypass {
		if trMap, trErr := s.store.ListSourceTranslationsMap(r.Context()); trErr == nil && len(trMap) > 0 {
			items, trSig = s.store.ApplyTranslations(r.Context(), items, trMap)
		}
	} else {
		trSig = "raw=1"
	}

	ext := formatToExt(format)
	meta := feed.Meta{
		Title:       vf.Name,
		Description: vf.Description,
		SiteURL:     s.cfg.PublicURL,
		FeedURL:     fmt.Sprintf("%s/vfeeds/%s.%s", s.cfg.PublicURL, vf.Slug, ext),
		ProxyMedia:  true,
	}
	s.writeFormattedFeed(w, r, meta, items, format, trSig)
}

func formatToExt(format string) string {
	switch format {
	case "atom":
		return "atom"
	case "json":
		return "json"
	default:
		return "xml"
	}
}

func (s *Server) writeFormattedFeed(w http.ResponseWriter, r *http.Request, meta feed.Meta, items []db.Item, format, extraETagSig string) {
	// Pre-compute stable ETag BEFORE rendering XML/JSON or running media-proxy HMAC/regex rewrites
	// so 304 Not Modified responses cost near-zero CPU on 1C1G VPSes.
	h := sha256.New()
	h.Write([]byte(fmt.Sprintf("%s|%s|%s|%v|%s|%s", meta.Title, meta.Description, meta.SiteURL, meta.ProxyMedia, format, extraETagSig)))
	for _, it := range items {
		h.Write([]byte(fmt.Sprintf("|%s:%s:%s:%d", it.GUID, it.ContentHash, it.Title, it.PublishedAt.UTC().Unix())))
	}
	etag := `W/"` + hex.EncodeToString(h.Sum(nil)[:12]) + `"`
	w.Header().Set("ETag", etag)
	w.Header().Set("Cache-Control", "public, max-age=15, must-revalidate")
	if r != nil && r.Header.Get("If-None-Match") == etag {
		w.WriteHeader(http.StatusNotModified)
		return
	}

	var out []byte
	var contentType string
	var err error
	switch format {
	case "atom":
		out, err = feed.RenderAtom(meta, items, s.mediaProxy)
		contentType = "application/atom+xml; charset=utf-8"
	case "json":
		out, err = feed.RenderJSONFeed(meta, items, s.mediaProxy)
		contentType = "application/feed+json; charset=utf-8"
	default:
		out, err = feed.RenderRSS2(meta, items, s.mediaProxy)
		contentType = "application/rss+xml; charset=utf-8"
	}
	if err != nil {
		http.Error(w, "render feed error", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", contentType)
	_, _ = w.Write(out)
}

func (s *Server) handleOPML(w http.ResponseWriter, r *http.Request) {
	sources, err := s.store.ListSources(r.Context())
	if err != nil {
		http.Error(w, "failed to load sources", http.StatusInternalServerError)
		return
	}
	vfeeds, _ := s.store.ListVirtualFeeds(r.Context())
	data, err := feed.RenderOPML(s.cfg.PublicURL, sources, vfeeds)
	if err != nil {
		http.Error(w, "failed to render OPML", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/x-opml; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="rssbar.opml"`)
	_, _ = w.Write(data)
}

// --- Discovery (One-Click URL-to-RSS) ---

type discoverInput struct {
	URL        string `json:"url"`
	Hint       string `json:"hint"`
	MinLevel   string `json:"min_level"`
	FullText   bool   `json:"full_text"`
	ProxyMedia bool   `json:"proxy_media"`
	ForceAI    bool   `json:"force_ai"`
}

func (s *Server) handleDiscover(w http.ResponseWriter, r *http.Request) {
	var in discoverInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
		return
	}
	in.URL = strings.TrimSpace(in.URL)
	if in.URL == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "url is required"})
		return
	}
	lowURL := strings.ToLower(in.URL)
	if !strings.HasPrefix(lowURL, "http://") && !strings.HasPrefix(lowURL, "https://") &&
		!strings.HasPrefix(lowURL, "wechat://") && !strings.HasPrefix(lowURL, "x://") &&
		!strings.HasPrefix(lowURL, "telegram://") && !strings.HasPrefix(lowURL, "tg://") {
		in.URL = "https://" + in.URL
	}

	// Step 1: L0 Protocol-First Fast Probe (skip L0 for walled-garden/federated social URLs routed directly to Python Social Adapters).
	var prefetchedHTML, prefetchedFinalURL, prefetchedCT string
	if !in.ForceAI && !isSocialAdapterURL(in.URL) && (in.MinLevel == "" || in.MinLevel == "auto" || in.MinLevel == "L0") {
		probe, err := s.l0.ProbeWebsiteFast(r.Context(), in.URL)
		if err == nil && probe != nil {
			// Zero-double-fetch fast path: target URL itself was already parsed as a native feed!
			if probe.DirectFeed != nil && len(probe.DirectFeed.Items) > 0 {
				s.writeDiscoveredL0Feed(w, in, probe, in.URL, probe.DirectFeed, "L0 Protocol-First parsed direct feed in single round-trip")
				return
			}
			// Zero-double-fetch fast path: target URL itself was already parsed as a sitemap!
			explicitSitemap := strings.Contains(strings.ToLower(in.URL), "sitemap") || strings.HasSuffix(strings.ToLower(in.URL), ".xml") || strings.HasSuffix(strings.ToLower(in.URL), ".xml.gz")
			if probe.DirectSitemap != nil && len(probe.DirectSitemap.Items) >= 3 && (explicitSitemap || probe.DirectSitemap.HasNewsMetadata) {
				s.writeDiscoveredL0Sitemap(w, in, probe, in.URL, probe.DirectSitemap, "L0 Protocol-First parsed direct sitemap in single round-trip")
				return
			}

			// Validate up to 3 candidate native feeds concurrently (preferring highest-priority primary feed)!
			if len(probe.NativeFeeds) > 0 {
				if bestURL, bestRes := s.validateNativeFeedsFast(r.Context(), probe.NativeFeeds); bestRes != nil {
					s.writeDiscoveredL0Feed(w, in, probe, bestURL, bestRes, "L0 Protocol-First discovered native feed")
					return
				}
			}

			// Only auto-select a Sitemap if user pasted a sitemap URL directly OR it actually carries Google News <news:news> items.
			for _, smURL := range probe.Sitemaps {
				low := strings.ToLower(smURL)
				if !explicitSitemap && !strings.Contains(low, "news") {
					continue
				}
				if l0Res, err := s.l0.FetchSitemap(r.Context(), smURL, "", "", nil, 25); err == nil && len(l0Res.Items) >= 3 && (explicitSitemap || l0Res.HasNewsMetadata) {
					s.writeDiscoveredL0Sitemap(w, in, probe, smURL, l0Res, "L0 Protocol-First discovered News Sitemap")
					return
				}
			}

			// Carry clean HTML already fetched by Go L0 so Python Worker skips redundant 2nd download!
			if probe.FetchedHTML != "" {
				prefetchedHTML = probe.FetchedHTML
				prefetchedFinalURL = probe.FinalURL
				prefetchedCT = probe.ContentType
			}
		}
	}

	// Step 2: Escalate to Python Worker (L1 TLS -> Hydration JSON -> Deterministic / Optional AI Recipe Synthesizer).
	if s.worker == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "no native feed found at L0 and Python extraction worker is unavailable"})
		return
	}
	creds := s.sched.ResolveCredentials(r.Context(), in.URL)
	proxyURL := s.cfg.DefaultProxy
	if creds != nil && creds.ProxyURL != "" {
		proxyURL = creds.ProxyURL
	}
	wResp, err := s.worker.Discover(r.Context(), workerclient.DiscoverRequest{
		URL:                   in.URL,
		Hint:                  in.Hint,
		MinLevel:              in.MinLevel,
		FullText:              in.FullText,
		ProxyMedia:            in.ProxyMedia,
		Credentials:           creds,
		ProxyURL:              proxyURL,
		PrefetchedHTML:        prefetchedHTML,
		PrefetchedFinalURL:    prefetchedFinalURL,
		PrefetchedContentType: prefetchedCT,
	})
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": err.Error()})
		return
	}
	cleanedPreview, imgRemoved := s.cleanWorkerItemsImages(r.Context(), wResp.PreviewItems, true)
	wResp.PreviewItems = cleanedPreview
	if imgRemoved > 0 {
		anyImgLeft := false
		for _, it := range wResp.PreviewItems {
			if it.ImageURL != "" {
				anyImgLeft = true
				break
			}
		}
		if !anyImgLeft {
			if strippedYAML, changed := stripImageRuleFromRecipeYAML(wResp.RecipeYAML); changed {
				wResp.RecipeYAML = strippedYAML
			}
			wResp.ValidationNotes = append(wResp.ValidationNotes, "检测到图片为空白占位图或无法加载，已自动取消图片抓取")
		} else {
			wResp.ValidationNotes = append(wResp.ValidationNotes, fmt.Sprintf("已自动跳过 %d 张无法加载或空白占位图片", imgRemoved))
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"name":             wResp.Name,
		"description":      wResp.Description,
		"site_url":         firstNonEmpty(wResp.SiteURL, in.URL),
		"resolved_url":     in.URL,
		"level_used":       wResp.LevelUsed,
		"strategy":         wResp.Strategy,
		"used_ai":          wResp.UsedAI,
		"auth_expired":     wResp.AuthExpired,
		"recipe_yaml":      wResp.RecipeYAML,
		"preview_items":    wResp.PreviewItems,
		"validation_notes": wResp.ValidationNotes,
		"error":            wResp.Error,
	})
}

func (s *Server) validateNativeFeedsFast(ctx context.Context, candidates []string) (string, *ingest.L0Result) {
	if len(candidates) == 0 {
		return "", nil
	}
	if len(candidates) == 1 {
		if res, err := s.l0.FetchNativeFeed(ctx, candidates[0], "", "", nil); err == nil && res != nil && len(res.Items) > 0 {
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
			if r, err := s.l0.FetchNativeFeed(vCtx, u, "", "", nil); err == nil && r != nil && len(r.Items) > 0 {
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
		if fr.idx == 0 {
			cancel()
			return fr.url, fr.res
		}
		if best == nil || fr.idx < best.idx {
			best = &copyFR
		}
	}
	if best != nil {
		return best.url, best.res
	}
	return "", nil
}

func (s *Server) writeDiscoveredL0Feed(w http.ResponseWriter, in discoverInput, probe *ingest.L0ProbeResult, feedURL string, l0Res *ingest.L0Result, notePrefix string) {
	rec := recipe.Recipe{
		ID:          db.MakeSlug(firstNonEmpty(l0Res.Title, probe.Title, hostOf(in.URL))),
		Name:        firstNonEmpty(l0Res.Title, probe.Title, hostOf(in.URL)),
		Description: firstNonEmpty(l0Res.Description, probe.Description),
		Version:     1,
		Match:       recipe.MatchSpec{URL: feedURL},
		Fetch:       recipe.FetchSpec{MinLevel: "L0", MaxLevel: "L1", PollInterval: "adaptive"},
		Extract:     recipe.ExtractSpec{Strategy: "native_feed"},
		Enrich:      recipe.EnrichSpec{FullText: in.FullText, ProxyMedia: in.ProxyMedia, MaxItems: 30},
		Health:      recipe.HealthSpec{MinItems: 1, AutoHeal: true},
	}
	rec.Normalize()
	yml, _ := rec.ToYAML()
	previewSlice := l0Res.Items[:min(len(l0Res.Items), 10)]
	if s.mediaProxy != nil {
		previewSlice, _ = s.mediaProxy.CleanItemsImages(context.Background(), previewSlice, true)
	} else {
		previewSlice = media.CleanItemsImagesStatic(previewSlice, nil)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"name":             rec.Name,
		"description":      rec.Description,
		"site_url":         firstNonEmpty(l0Res.SiteURL, in.URL),
		"resolved_url":     feedURL,
		"level_used":       "L0",
		"strategy":         "native_feed",
		"used_ai":          false,
		"recipe_yaml":      yml,
		"preview_items":    previewSlice,
		"validation_notes": []string{fmt.Sprintf("%s (%d items)", notePrefix, len(l0Res.Items))},
	})
}

func (s *Server) writeDiscoveredL0Sitemap(w http.ResponseWriter, in discoverInput, probe *ingest.L0ProbeResult, smURL string, l0Res *ingest.L0Result, notePrefix string) {
	rec := recipe.Recipe{
		ID:          db.MakeSlug(firstNonEmpty(probe.Title, l0Res.Title, hostOf(in.URL))),
		Name:        firstNonEmpty(probe.Title, l0Res.Title, hostOf(in.URL)),
		Description: probe.Description,
		Version:     1,
		Match:       recipe.MatchSpec{URL: smURL},
		Fetch:       recipe.FetchSpec{MinLevel: "L0", MaxLevel: "L1", PollInterval: "adaptive"},
		Extract:     recipe.ExtractSpec{Strategy: "sitemap"},
		Enrich:      recipe.EnrichSpec{FullText: in.FullText, ProxyMedia: in.ProxyMedia, MaxItems: 30},
		Health:      recipe.HealthSpec{MinItems: 1, AutoHeal: true},
	}
	rec.Normalize()
	yml, _ := rec.ToYAML()
	writeJSON(w, http.StatusOK, map[string]any{
		"name":             rec.Name,
		"description":      rec.Description,
		"site_url":         in.URL,
		"resolved_url":     smURL,
		"level_used":       "L0",
		"strategy":         "sitemap",
		"used_ai":          false,
		"recipe_yaml":      yml,
		"preview_items":    l0Res.Items[:min(len(l0Res.Items), 10)],
		"validation_notes": []string{fmt.Sprintf("%s (%d items)", notePrefix, len(l0Res.Items))},
	})
}

// --- Sources Handlers ---

func (s *Server) handleListSources(w http.ResponseWriter, r *http.Request) {
	list, err := s.store.ListSources(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"public_url": s.cfg.PublicURL,
		"sources":    list,
	})
}

type createSourceInput struct {
	Name          string                    `json:"name"`
	Slug          string                    `json:"slug"`
	Description   string                    `json:"description"`
	URL           string                    `json:"url"`
	SiteURL       string                    `json:"site_url"`
	Tags          []string                  `json:"tags"`
	CurrentLevel  string                    `json:"current_level"`
	RecipeYAML    string                    `json:"recipe_yaml"`
	AutoHeal      *bool                     `json:"auto_heal"`
	FullText      bool                      `json:"full_text"`
	ProxyMedia    *bool                     `json:"proxy_media"`
	EgressProfile string                    `json:"egress_profile"`
	PollMinutes   int                       `json:"poll_minutes"`
	InitialItems  []workerclient.WorkerItem `json:"initial_items"`
}

func (s *Server) handleCreateSource(w http.ResponseWriter, r *http.Request) {
	var in createSourceInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 4<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}
	if strings.TrimSpace(in.Name) == "" || strings.TrimSpace(in.URL) == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name and url are required"})
		return
	}
	if strings.TrimSpace(in.RecipeYAML) != "" {
		if _, err := recipe.ParseYAML(in.RecipeYAML); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid recipe_yaml: " + err.Error()})
			return
		}
	}

	autoHeal := true
	if in.AutoHeal != nil {
		autoHeal = *in.AutoHeal
	}
	proxyMedia := true
	if in.ProxyMedia != nil {
		proxyMedia = *in.ProxyMedia
	}
	pollSec := s.clampPollSec(in.PollMinutes * 60)

	nextFetchAt := time.Now().UTC()
	if len(in.InitialItems) > 0 {
		// Prevent scheduler from racing with initial seed items before UpsertItems completes.
		nextFetchAt = nextFetchAt.Add(time.Duration(pollSec) * time.Second)
	}
	src := &db.Source{
		Slug:            in.Slug,
		Name:            strings.TrimSpace(in.Name),
		Description:     strings.TrimSpace(in.Description),
		Type:            db.SourceTypeWeb,
		URL:             strings.TrimSpace(in.URL),
		SiteURL:         firstNonEmpty(in.SiteURL, in.URL),
		Tags:            in.Tags,
		Enabled:         true,
		CurrentLevel:    firstNonEmpty(in.CurrentLevel, "L0"),
		RecipeYAML:      in.RecipeYAML,
		AutoHeal:        autoHeal,
		FullText:        in.FullText,
		ProxyMedia:      proxyMedia,
		EgressProfile:   firstNonEmpty(in.EgressProfile, "direct"),
		PollIntervalSec: pollSec,
		NextFetchAt:     nextFetchAt,
	}
	if err := s.store.CreateSource(r.Context(), src, "initial"); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	// Seed initial preview items if provided so the feed is non-empty immediately!
	if len(in.InitialItems) > 0 {
		dbItems := make([]db.Item, 0, len(in.InitialItems))
		for _, wi := range in.InitialItems {
			dbItems = append(dbItems, wi.ToDBItem())
		}
		if s.mediaProxy != nil {
			dbItems, _ = s.mediaProxy.CleanItemsImages(r.Context(), dbItems, true)
		} else {
			dbItems = media.CleanItemsImagesStatic(dbItems, nil)
		}
		inserted, _ := s.store.UpsertItems(r.Context(), src.ID, dbItems)
		_ = s.store.RecordFetchResult(r.Context(), src.ID, src.CurrentLevel, "ok", "", "", "", len(dbItems), inserted, 0, pollSec, time.Now().UTC().Add(time.Duration(pollSec)*time.Second))
	} else if s.cfg.SchedulerEnabled && s.sched != nil {
		// Trigger immediate tracked background fetch.
		srcCopy := *src
		s.spawnBG(func(bgCtx context.Context) {
			// FetchSource bounds each phase itself; this outer cap only covers the domain wait + optional heal.
			ctx, cancel := context.WithTimeout(bgCtx, 3*(s.cfg.WorkerTimeout+15*time.Second))
			defer cancel()
			s.sched.FetchSource(ctx, &srcCopy)
		})
	}

	fresh, _ := s.store.GetSource(r.Context(), src.ID)
	if fresh == nil {
		fresh = src
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"source":    fresh,
		"feed_urls": s.feedURLsFor(fresh.Slug),
	})
}

func (s *Server) handleCreateNewsletter(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name        string   `json:"name"`
		Description string   `json:"description"`
		Slug        string   `json:"slug"`
		Tags        []string `json:"tags"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}
	if strings.TrimSpace(in.Name) == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name is required"})
		return
	}
	localPart := "sub-" + crypto.RandomHex(5)
	inboundAddr := fmt.Sprintf("%s@%s", localPart, s.cfg.SMTPDomain)

	src := &db.Source{
		Slug:           in.Slug,
		Name:           strings.TrimSpace(in.Name),
		Description:    strings.TrimSpace(in.Description),
		Type:           db.SourceTypeNewsletter,
		Tags:           in.Tags,
		Enabled:        true,
		CurrentLevel:   "SMTP",
		ProxyMedia:     true,
		InboundAddress: inboundAddr,
		LastStatus:     "ok",
	}
	if err := s.store.CreateSource(r.Context(), src, "newsletter"); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"source":          src,
		"inbound_address": inboundAddr,
		"feed_urls":       s.feedURLsFor(src.Slug),
	})
}

func (s *Server) handleCreatePushSource(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name        string   `json:"name"`
		Description string   `json:"description"`
		SiteURL     string   `json:"site_url"`
		Slug        string   `json:"slug"`
		Tags        []string `json:"tags"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}
	if strings.TrimSpace(in.Name) == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name is required"})
		return
	}
	pushToken := "push_" + crypto.RandomHex(16)
	src := &db.Source{
		Slug:         in.Slug,
		Name:         strings.TrimSpace(in.Name),
		Description:  strings.TrimSpace(in.Description),
		SiteURL:      strings.TrimSpace(in.SiteURL),
		Type:         db.SourceTypePush,
		Tags:         in.Tags,
		Enabled:      true,
		CurrentLevel: "PUSH",
		ProxyMedia:   true,
		PushToken:    pushToken,
		LastStatus:   "ok",
	}
	if err := s.store.CreateSource(r.Context(), src, "push"); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"source":     src,
		"ingest_url": fmt.Sprintf("%s/api/v1/ingest/%s", s.cfg.PublicURL, src.ID),
		"push_token": pushToken,
		"feed_urls":  s.feedURLsFor(src.Slug),
	})
}

func (s *Server) handlePushIngest(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	token := extractBearer(r)
	src, err := s.store.GetSourceLight(r.Context(), id)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	okAdmin := s.cfg.AdminToken != "" && subtle.ConstantTimeCompare([]byte(token), []byte(s.cfg.AdminToken)) == 1
	okPush := src != nil && src.Type == db.SourceTypePush && src.PushToken != "" && subtle.ConstantTimeCompare([]byte(token), []byte(src.PushToken)) == 1
	// Authenticate BEFORE disclosing source existence or type to prevent pre-auth ID enumeration.
	if s.cfg.AdminToken != "" || (src != nil && src.PushToken != "") || token == "" {
		if !okAdmin && !okPush {
			if s.cfg.AdminToken != "" || src == nil || src.PushToken != "" {
				writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid push token"})
				return
			}
		}
	}
	if src == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	if src.Type != db.SourceTypePush {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "target source does not accept push ingest"})
		return
	}

	var payload struct {
		Items []workerclient.WorkerItem `json:"items"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 8<<20)).Decode(&payload); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON items payload"})
		return
	}
	dbItems := make([]db.Item, 0, len(payload.Items))
	for _, wi := range payload.Items {
		dbItems = append(dbItems, wi.ToDBItem())
	}
	if s.mediaProxy != nil {
		dbItems, _ = s.mediaProxy.CleanItemsImages(r.Context(), dbItems, true)
	} else {
		dbItems = media.CleanItemsImagesStatic(dbItems, nil)
	}
	inserted, err := s.store.UpsertItems(r.Context(), src.ID, dbItems)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	_ = s.store.RecordFetchResult(r.Context(), src.ID, "PUSH", "ok", "", "", "", len(dbItems), inserted, 0, src.PollIntervalSec, time.Now().UTC().Add(24*time.Hour))
	if inserted > 0 && src.Translation != nil && src.Translation.Enabled {
		if s.sched != nil {
			s.sched.EnqueueTranslate(src.ID, min(inserted, 10))
		} else if s.translator != nil {
			s.spawnBG(func(bgCtx context.Context) {
				s.translator.TranslateNewItemsForSource(bgCtx, src.ID, min(inserted, 10))
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"status":         "ok",
		"items_received": len(dbItems),
		"items_inserted": inserted,
	})
}

func (s *Server) handleTestNewsletterEmail(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	src, err := s.store.GetSource(r.Context(), id)
	if err != nil || src == nil || src.InboundAddress == "" {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "newsletter source not found"})
		return
	}
	if s.smtpSrv == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "newsletter ingest handler unavailable"})
		return
	}
	var in struct {
		From    string `json:"from"`
		Subject string `json:"subject"`
		HTML    string `json:"html"`
		RawMIME string `json:"raw_mime"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}
	raw := in.RawMIME
	if raw == "" {
		from := firstNonEmpty(in.From, "Newsletter Demo <digest@example.com>")
		subj := firstNonEmpty(in.Subject, "Test Newsletter Issue")
		body := firstNonEmpty(in.HTML, "<h2>Hello from RSSBar Newsletter-to-RSS</h2><p>This email was converted directly into an RSS item.</p>")
		raw = fmt.Sprintf("From: %s\r\nTo: %s\r\nSubject: %s\r\nDate: %s\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n%s",
			from, src.InboundAddress, subj, time.Now().UTC().Format(time.RFC1123Z), body)
	}
	item, err := s.smtpSrv.IngestRawEmail(r.Context(), src.InboundAddress, []byte(raw))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if s.translator != nil && src.Translation != nil && src.Translation.Enabled {
		if s.sched != nil {
			s.sched.EnqueueTranslate(src.ID, 5)
		} else {
			s.spawnBG(func(bgCtx context.Context) {
				s.translator.TranslateNewItemsForSource(bgCtx, src.ID, 5)
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"status": "ok", "item": item})
}

func (s *Server) handleGetSource(w http.ResponseWriter, r *http.Request) {
	src, err := s.store.GetSource(r.Context(), r.PathValue("id"))
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	if src == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"source":    src,
		"feed_urls": s.feedURLsFor(src.Slug),
	})
}

func (s *Server) handleUpdateSource(w http.ResponseWriter, r *http.Request) {
	src, err := s.store.GetSource(r.Context(), r.PathValue("id"))
	if err != nil || src == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	var in struct {
		Name            *string  `json:"name"`
		Description     *string  `json:"description"`
		URL             *string  `json:"url"`
		SiteURL         *string  `json:"site_url"`
		Tags            []string `json:"tags"`
		Enabled         *bool    `json:"enabled"`
		AutoHeal        *bool    `json:"auto_heal"`
		FullText        *bool    `json:"full_text"`
		ProxyMedia      *bool    `json:"proxy_media"`
		EgressProfile   *string  `json:"egress_profile"`
		PollIntervalSec *int     `json:"poll_interval_sec"`
		PollMinutes     *int     `json:"poll_minutes"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}
	oldInterval := src.PollIntervalSec
	oldURL := src.URL
	wasEnabled := src.Enabled

	if in.Name != nil {
		trimmed := strings.TrimSpace(*in.Name)
		if trimmed == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "订阅源名称不能为空"})
			return
		}
		src.Name = trimmed
	}
	if in.Description != nil {
		src.Description = strings.TrimSpace(*in.Description)
	}
	urlChanged := false
	if in.URL != nil {
		newURL := strings.TrimSpace(*in.URL)
		if newURL != "" && newURL != oldURL {
			src.URL = newURL
			src.ETag = ""
			src.LastModified = ""
			urlChanged = true
		}
	}
	if in.SiteURL != nil {
		src.SiteURL = strings.TrimSpace(*in.SiteURL)
	}
	if in.Tags != nil {
		src.Tags = in.Tags
	}
	if in.Enabled != nil {
		src.Enabled = *in.Enabled
	}
	if in.AutoHeal != nil {
		src.AutoHeal = *in.AutoHeal
	}
	if in.FullText != nil {
		src.FullText = *in.FullText
	}
	if in.ProxyMedia != nil {
		src.ProxyMedia = *in.ProxyMedia
	}
	if in.EgressProfile != nil {
		src.EgressProfile = *in.EgressProfile
	}
	requestedSec := 0
	if in.PollIntervalSec != nil {
		requestedSec = *in.PollIntervalSec
	} else if in.PollMinutes != nil {
		requestedSec = *in.PollMinutes * 60
	}
	if requestedSec > 0 {
		src.PollIntervalSec = s.clampPollSec(requestedSec)
	}

	// Recalculate next_fetch_at immediately whenever the user modifies refresh frequency
	// or re-enables a paused source, so a shortened interval takes effect right away!
	now := time.Now().UTC()
	shouldWakeScheduler := false
	if src.PollIntervalSec != oldInterval || (!wasEnabled && src.Enabled) {
		if src.LastFetchAt != nil && !src.LastFetchAt.IsZero() {
			candidate := src.LastFetchAt.UTC().Add(time.Duration(src.PollIntervalSec) * time.Second)
			if candidate.Before(now) {
				src.NextFetchAt = now
			} else {
				src.NextFetchAt = candidate
			}
		} else {
			src.NextFetchAt = now
		}
		if src.Enabled && !src.NextFetchAt.After(now.Add(time.Second)) {
			shouldWakeScheduler = true
		}
	}

	if err := s.store.UpdateSourceMeta(r.Context(), src); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	// If URL changed, also sync match.url inside stored RecipeYAML and invalidate cached parsed recipe!
	if urlChanged && strings.TrimSpace(src.RecipeYAML) != "" {
		if parsedRec, pErr := recipe.ParseYAML(src.RecipeYAML); pErr == nil && parsedRec != nil {
			parsedRec.Match.URL = src.URL
			if updatedYML, yErr := parsedRec.ToYAML(); yErr == nil && updatedYML != "" {
				_, _ = s.store.UpdateSourceRecipe(r.Context(), src.ID, updatedYML, "", "url_updated")
				src.RecipeYAML = updatedYML
			}
		}
		if s.sched != nil {
			s.sched.InvalidateRecipe(src.ID)
			shouldWakeScheduler = true
		}
	}
	if shouldWakeScheduler && s.sched != nil {
		s.sched.TriggerNow()
	}
	writeJSON(w, http.StatusOK, map[string]any{"source": src})
}

func (s *Server) handleDeleteSource(w http.ResponseWriter, r *http.Request) {
	idOrSlug := r.PathValue("id")
	src, _ := s.store.GetSourceLight(r.Context(), idOrSlug)
	if err := s.store.DeleteSource(r.Context(), idOrSlug); err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	if src != nil && s.sched != nil {
		s.sched.InvalidateRecipe(src.ID)
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

func (s *Server) handleSourceItems(w http.ResponseWriter, r *http.Request) {
	src, err := s.store.GetSource(r.Context(), r.PathValue("id"))
	if err != nil || src == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	limit := parseIntQuery(r, "limit", 50)
	items, err := s.store.ListItemsBySource(r.Context(), src.ID, limit)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	items = media.CleanItemsImagesStatic(items, s.mediaProxy)
	if r.URL.Query().Get("raw") != "1" && src.Translation != nil && src.Translation.Enabled {
		items, _ = s.store.ApplyTranslations(r.Context(), items, map[string]*db.SourceTranslation{src.ID: src.Translation})
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "translation": src.Translation})
}

func (s *Server) handleTriggerFetch(w http.ResponseWriter, r *http.Request) {
	src, err := s.store.GetSource(r.Context(), r.PathValue("id"))
	if err != nil || src == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	if s.sched == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "scheduler unavailable"})
		return
	}
	out := s.sched.FetchSource(r.Context(), src)
	writeJSON(w, http.StatusOK, out)
}

func (s *Server) handleTriggerHeal(w http.ResponseWriter, r *http.Request) {
	src, err := s.store.GetSource(r.Context(), r.PathValue("id"))
	if err != nil || src == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	if s.worker == nil || s.sched == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "worker unavailable"})
		return
	}
	// A generic DOM heal would silently replace a native feed or a dedicated social adapter recipe.
	parsedRec, _ := recipe.ParseYAML(src.RecipeYAML)
	if !scheduler.IsHealableRecipe(src.URL, parsedRec) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "该订阅源使用原生 RSS 或平台专用适配器，不支持通用 AI 自愈；请在订阅详情中检查凭据或重新抓取"})
		return
	}
	creds := s.sched.ResolveCredentials(r.Context(), src.URL)
	proxyURL := s.sched.ResolveProxyURL(src, creds)
	healResp, err := s.worker.Heal(r.Context(), workerclient.HealRequest{
		URL:           src.URL,
		OldRecipeYAML: src.RecipeYAML,
		FailureReason: firstNonEmpty(src.LastError, "manual self-heal triggered by operator"),
		Credentials:   creds,
		ProxyURL:      proxyURL,
	})
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": err.Error()})
		return
	}
	if healResp.Healed && strings.TrimSpace(healResp.NewRecipeYAML) != "" {
		reason := "ai_heal_manual"
		if !healResp.UsedAI {
			reason = "heuristic_heal_manual"
		}
		newVer, err := s.store.UpdateSourceRecipe(r.Context(), src.ID, healResp.NewRecipeYAML, healResp.LevelUsed, reason)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		dbItems := make([]db.Item, 0, len(healResp.PreviewItems))
		for _, wi := range healResp.PreviewItems {
			dbItems = append(dbItems, wi.ToDBItem())
		}
		if s.mediaProxy != nil {
			dbItems, _ = s.mediaProxy.CleanItemsImages(r.Context(), dbItems, true)
		} else {
			dbItems = media.CleanItemsImagesStatic(dbItems, nil)
		}
		inserted, _ := s.store.UpsertItems(r.Context(), src.ID, dbItems)
		_ = s.store.RecordFetchResult(r.Context(), src.ID, healResp.LevelUsed, "healed", "", "", "", len(dbItems), inserted, 0, src.PollIntervalSec, time.Now().UTC().Add(time.Duration(src.PollIntervalSec)*time.Second))
		writeJSON(w, http.StatusOK, map[string]any{
			"healed":           true,
			"used_ai":          healResp.UsedAI,
			"new_version":      newVer,
			"level_used":       healResp.LevelUsed,
			"new_recipe_yaml":  healResp.NewRecipeYAML,
			"items_inserted":   inserted,
			"preview_items":    healResp.PreviewItems,
			"validation_notes": healResp.ValidationNotes,
		})
		return
	}
	writeJSON(w, http.StatusOK, healResp)
}

func (s *Server) handleListRecipeVersions(w http.ResponseWriter, r *http.Request) {
	src, err := s.store.GetSource(r.Context(), r.PathValue("id"))
	if err != nil || src == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	vers, err := s.store.ListRecipeVersions(r.Context(), src.ID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"versions": vers})
}

func (s *Server) handleUpdateRecipe(w http.ResponseWriter, r *http.Request) {
	src, err := s.store.GetSource(r.Context(), r.PathValue("id"))
	if err != nil || src == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	var in struct {
		RecipeYAML string `json:"recipe_yaml"`
		Reason     string `json:"reason"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 2<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}
	parsed, err := recipe.ParseYAML(in.RecipeYAML)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid recipe YAML: " + err.Error()})
		return
	}
	ver, err := s.store.UpdateSourceRecipe(r.Context(), src.ID, in.RecipeYAML, parsed.Fetch.MinLevel, firstNonEmpty(in.Reason, "manual_edit"))
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	if s.sched != nil {
		s.sched.TriggerNow()
	}
	writeJSON(w, http.StatusOK, map[string]any{"version": ver, "status": "updated"})
}

func (s *Server) handleRollbackRecipe(w http.ResponseWriter, r *http.Request) {
	src, err := s.store.GetSource(r.Context(), r.PathValue("id"))
	if err != nil || src == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "source not found"})
		return
	}
	targetVer, err := strconv.Atoi(r.PathValue("version"))
	if err != nil || targetVer <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid version number"})
		return
	}
	newVer, err := s.store.RollbackRecipeVersion(r.Context(), src.ID, targetVer)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "recipe version not found"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"rolled_back_to": targetVer, "new_version": newVer})
}

// --- Virtual Feeds ---

func (s *Server) handleListVirtualFeeds(w http.ResponseWriter, r *http.Request) {
	list, err := s.store.ListVirtualFeeds(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"virtual_feeds": list})
}

func (s *Server) handleCreateVirtualFeed(w http.ResponseWriter, r *http.Request) {
	var in db.VirtualFeed
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}
	if strings.TrimSpace(in.Name) == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name is required"})
		return
	}
	if err := s.store.CreateVirtualFeed(r.Context(), &in); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"virtual_feed": in,
		"feed_urls": map[string]string{
			"rss":  fmt.Sprintf("%s/vfeeds/%s.xml", s.cfg.PublicURL, in.Slug),
			"atom": fmt.Sprintf("%s/vfeeds/%s.atom", s.cfg.PublicURL, in.Slug),
			"json": fmt.Sprintf("%s/vfeeds/%s.json", s.cfg.PublicURL, in.Slug),
		},
	})
}

func (s *Server) handleDeleteVirtualFeed(w http.ResponseWriter, r *http.Request) {
	_ = s.store.DeleteVirtualFeed(r.Context(), r.PathValue("id"))
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// --- Encrypted Credentials Vault ---

func (s *Server) handleListCredentials(w http.ResponseWriter, r *http.Request) {
	list, err := s.store.ListCredentials(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"credentials": list})
}

func (s *Server) handleUpsertCredential(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Domain        string            `json:"domain"`
		Label         string            `json:"label"`
		Cookies       string            `json:"cookies"`
		Headers       map[string]string `json:"headers"`
		ProxyURL      string            `json:"proxy_url"`
		MergeExisting bool              `json:"merge_existing"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}
	in.Domain = strings.ToLower(strings.TrimSpace(in.Domain))
	if in.Domain == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "domain is required"})
		return
	}
	payload := db.CredentialPayload{
		Cookies:  in.Cookies,
		Headers:  in.Headers,
		ProxyURL: in.ProxyURL,
	}
	if in.MergeExisting {
		if existing, err := s.store.GetCredentialByDomain(r.Context(), in.Domain); err == nil && existing != nil {
			if raw, decErr := s.vault.Decrypt(existing.EncryptedBlob); decErr == nil {
				var prev db.CredentialPayload
				if json.Unmarshal(raw, &prev) == nil {
					if strings.TrimSpace(payload.Cookies) == "" {
						payload.Cookies = prev.Cookies
					}
					if strings.TrimSpace(payload.ProxyURL) == "" {
						payload.ProxyURL = prev.ProxyURL
					}
					mergedHeaders := make(map[string]string, len(prev.Headers)+len(in.Headers))
					for k, v := range prev.Headers {
						if strings.TrimSpace(v) != "" {
							mergedHeaders[k] = v
						}
					}
					for k, v := range in.Headers {
						if strings.TrimSpace(v) != "" {
							mergedHeaders[k] = v
						}
					}
					if len(mergedHeaders) > 0 {
						payload.Headers = mergedHeaders
					} else {
						payload.Headers = nil
					}
				}
			}
			if strings.TrimSpace(in.Label) == "" {
				in.Label = existing.Label
			}
		}
	}
	payloadBytes, _ := json.Marshal(payload)
	enc, err := s.vault.Encrypt(payloadBytes)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "encrypt credential failed"})
		return
	}
	cred, err := s.store.UpsertCredential(r.Context(), in.Domain, in.Label, enc)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	// Auto-revive any `auth_expired` sources on this domain and trigger immediate refresh!
	revived, _ := s.store.ResetAuthExpiredByDomain(r.Context(), in.Domain)
	if s.cfg.SchedulerEnabled && s.sched != nil {
		for _, src := range revived {
			srcCopy := src
			s.spawnBG(func(bgCtx context.Context) {
				ctx, cancel := context.WithTimeout(bgCtx, s.cfg.WorkerTimeout+10*time.Second)
				defer cancel()
				s.sched.FetchSource(ctx, &srcCopy)
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"credential":      cred,
		"revived_sources": len(revived),
	})
}

// --- Walled-Garden & Federated Social Platform Handlers ---

func isSocialAdapterURL(rawURL string) bool {
	low := strings.ToLower(strings.TrimSpace(rawURL))
	if strings.HasPrefix(low, "wechat://") || strings.HasPrefix(low, "x://") ||
		strings.HasPrefix(low, "telegram://") || strings.HasPrefix(low, "tg://") {
		return true
	}
	u, err := url.Parse(low)
	if err != nil {
		return false
	}
	h := u.Hostname()
	return h == "x.com" || h == "www.x.com" || h == "twitter.com" || h == "www.twitter.com" ||
		h == "mobile.twitter.com" || h == "fxtwitter.com" || h == "www.fxtwitter.com" || h == "vxtwitter.com" || h == "fixupx.com" ||
		strings.HasSuffix(h, "xiaohongshu.com") ||
		h == "zhihu.com" || h == "www.zhihu.com" || h == "zhuanlan.zhihu.com" ||
		h == "mp.weixin.qq.com" ||
		h == "bsky.app" || h == "www.bsky.app" ||
		h == "t.me" || h == "www.t.me" || h == "telegram.me" || h == "www.telegram.me" || h == "telegram.dog" || h == "www.telegram.dog"
}

func sourceMatchesPlatform(src db.Source, platID, dom string) bool {
	checkURL := func(raw string) bool {
		low := strings.ToLower(strings.TrimSpace(raw))
		if low == "" {
			return false
		}
		if platID == "wechat_mp" && strings.HasPrefix(low, "wechat://") {
			return true
		}
		if platID == "x" && strings.HasPrefix(low, "x://") {
			return true
		}
		if platID == "telegram" && (strings.HasPrefix(low, "telegram://") || strings.HasPrefix(low, "tg://")) {
			return true
		}
		if !strings.Contains(low, "://") {
			low = "https://" + low
		}
		u, err := url.Parse(low)
		if err != nil {
			return false
		}
		h := strings.ToLower(strings.TrimSuffix(u.Hostname(), "."))
		if h == "" {
			return false
		}
		if h == dom || strings.HasSuffix(h, "."+dom) {
			return true
		}
		if platID == "x" && (h == "twitter.com" || strings.HasSuffix(h, ".twitter.com") ||
			h == "fxtwitter.com" || strings.HasSuffix(h, ".fxtwitter.com") ||
			h == "vxtwitter.com" || h == "fixupx.com") {
			return true
		}
		if platID == "telegram" && (h == "telegram.me" || strings.HasSuffix(h, ".telegram.me") ||
			h == "telegram.dog" || strings.HasSuffix(h, ".telegram.dog")) {
			return true
		}
		return false
	}
	if checkURL(src.URL) || checkURL(src.SiteURL) {
		return true
	}
	if platID == "wechat_mp" && strings.Contains(strings.ToLower(src.RecipeYAML), "wechat://") {
		return true
	}
	if platID == "telegram" {
		lowYAML := strings.ToLower(src.RecipeYAML)
		if strings.Contains(lowYAML, "source: telegram:") ||
			strings.Contains(lowYAML, "source: 'telegram:") ||
			strings.Contains(lowYAML, `source: "telegram:`) {
			return true
		}
	}
	return false
}

func (s *Server) handleSocialStatus(w http.ResponseWriter, r *http.Request) {
	creds, _ := s.store.ListCredentials(r.Context())
	credMap := map[string]db.Credential{}
	for _, c := range creds {
		credMap[strings.ToLower(c.Domain)] = c
	}
	sources, _ := s.store.ListSources(r.Context())

	type platformStatus struct {
		ID             string `json:"id"`
		Name           string `json:"name"`
		Domain         string `json:"domain"`
		HasCredential  bool   `json:"has_credential"`
		CredentialNote string `json:"credential_note,omitempty"`
		SourceCount    int    `json:"source_count"`
		AuthExpiredCnt int    `json:"auth_expired_count"`
	}
	defs := []struct{ id, name, dom string }{
		{"x", "X (Twitter)", "x.com"},
		{"telegram", "Telegram", "t.me"},
		{"xiaohongshu", "小红书", "xiaohongshu.com"},
		{"zhihu", "知乎", "zhihu.com"},
		{"wechat_mp", "微信公众号", "mp.weixin.qq.com"},
		{"bluesky", "Bluesky (ATProto 开放协议)", "bsky.app"},
	}
	out := make([]platformStatus, 0, len(defs))
	for _, d := range defs {
		ps := platformStatus{ID: d.id, Name: d.name, Domain: d.dom}
		if c, ok := credMap[d.dom]; ok {
			ps.HasCredential = true
			ps.CredentialNote = c.Label
		} else if d.id == "x" {
			if c, ok := credMap["twitter.com"]; ok {
				ps.HasCredential = true
				ps.CredentialNote = c.Label
			}
		} else if d.id == "telegram" {
			if c, ok := credMap["telegram.me"]; ok {
				ps.HasCredential = true
				ps.CredentialNote = c.Label
			}
		} else if d.id == "bluesky" {
			ps.HasCredential = true
			ps.CredentialNote = "开放协议无需登录"
		}
		for _, src := range sources {
			if sourceMatchesPlatform(src, d.id, d.dom) {
				ps.SourceCount++
				if src.LastStatus == "auth_expired" {
					ps.AuthExpiredCnt++
				}
			}
		}
		out = append(out, ps)
	}

	// Build safe, non-secret X multi-channel readiness snapshot for the Optimized Subscription UI.
	xVault := s.sched.ResolveCredentials(r.Context(), "https://x.com")
	xHasByocCookie := false
	xVaultBearer := false
	xVaultApiKey := false
	xVaultBridge := false
	if xVault != nil {
		lowCk := strings.ToLower(xVault.Cookies)
		xHasByocCookie = strings.Contains(lowCk, "auth_token=") && strings.Contains(lowCk, "ct0=")
		if xVault.Headers != nil {
			xVaultBearer = strings.TrimSpace(xVault.Headers["X-Bearer-Token"]) != ""
			xVaultApiKey = strings.TrimSpace(xVault.Headers["X-API-Key"]) != ""
			xVaultBridge = strings.TrimSpace(xVault.Headers["X-Bridge-URL"]) != ""
		}
	}
	xChannels := map[string]any{
		"ssr_relay_ready":        true,
		"zero_login_ready":       true,
		"fx_timeline_ready":      true,
		"gnews_search_ready":     true,
		"trends_ready":           true,
		"news_ready":             true,
		"gnews_decode_cache":     0,
		"ssr_relay_state":        "unknown",
		"byoc_graphql_ready":     xHasByocCookie,
		"api_v2_ready":           xVaultBearer,
		"twitterapi_io_ready":    xVaultApiKey,
		"bridge_ready":           xVaultBridge,
		"syndication_uid_ready":  true,
		"syndication_list_ready": true,
		"browser_enabled":        false,
		"cached_users":           0,
	}
	// Build safe, non-secret Telegram multi-channel readiness snapshot.
	tgVault := s.sched.ResolveCredentials(r.Context(), "https://t.me")
	tgVaultBridge := false
	tgVaultBridgeCount := 0
	tgVaultProxy := false
	if tgVault != nil {
		if tgVault.ProxyURL != "" {
			tgVaultProxy = true
		}
		if tgVault.Headers != nil {
			rawB := strings.TrimSpace(tgVault.Headers["X-Telegram-Bridge-URL"])
			if rawB != "" {
				tgVaultBridge = true
				seenB := map[string]bool{}
				for _, part := range strings.FieldsFunc(rawB, func(r rune) bool { return r == ',' || r == ';' || r == ' ' || r == '\n' || r == '\t' }) {
					p := strings.TrimRight(part, "/")
					lowP := strings.ToLower(p)
					if (strings.HasPrefix(lowP, "http://") || strings.HasPrefix(lowP, "https://")) && !seenB[lowP] {
						seenB[lowP] = true
						tgVaultBridgeCount++
					}
				}
			}
		}
	}
	tgChannels := map[string]any{
		"zero_login_ready":  true,
		"web_preview_ready": true,
		"embed_ready":       true,
		"bridge_ready":      tgVaultBridge,
		"proxy_ready":       tgVaultProxy || s.cfg.DefaultProxy != "",
	}
	if tgVaultBridgeCount > 0 {
		tgChannels["bridge_count"] = tgVaultBridgeCount
	}

	if s.worker != nil {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if wh, err := s.worker.Health(ctx); err == nil && wh != nil && wh.Extra != nil {
			if rawXC, ok := wh.Extra["x_channels"].(map[string]any); ok {
				if v, ok := rawXC["ssr_relay_ready"].(bool); ok {
					xChannels["ssr_relay_ready"] = v
				}
				if v, ok := rawXC["zero_login_ready"].(bool); ok {
					xChannels["zero_login_ready"] = v
				}
				if v, ok := rawXC["fx_timeline_ready"].(bool); ok {
					xChannels["fx_timeline_ready"] = v
				}
				if v, ok := rawXC["gnews_search_ready"].(bool); ok {
					xChannels["gnews_search_ready"] = v
				}
				if v, ok := rawXC["trends_ready"].(bool); ok {
					xChannels["trends_ready"] = v
				}
				if v, ok := rawXC["news_ready"].(bool); ok {
					xChannels["news_ready"] = v
				}
				if v, ok := rawXC["gnews_decode_cache"].(float64); ok {
					xChannels["gnews_decode_cache"] = int(v)
				}
				if v, ok := rawXC["ssr_relay_state"].(string); ok && v != "" {
					xChannels["ssr_relay_state"] = v
				}
				if v, ok := rawXC["api_v2_env"].(bool); ok && v {
					xChannels["api_v2_ready"] = true
				}
				if v, ok := rawXC["twitterapi_io_env"].(bool); ok && v {
					xChannels["twitterapi_io_ready"] = true
				}
				if v, ok := rawXC["bridge_count"].(float64); ok && v > 0 {
					xChannels["bridge_ready"] = true
					xChannels["bridge_count"] = int(v)
				}
				if v, ok := rawXC["syndication_uid_ready"].(bool); ok {
					xChannels["syndication_uid_ready"] = v
				}
				if v, ok := rawXC["syndication_list_ready"].(bool); ok {
					xChannels["syndication_list_ready"] = v
				}
				if v, ok := rawXC["browser_enabled"].(bool); ok {
					xChannels["browser_enabled"] = v
				}
				if v, ok := rawXC["cached_users"].(float64); ok {
					xChannels["cached_users"] = int(v)
				}
				if v, ok := rawXC["cooldowns"]; ok {
					xChannels["cooldowns"] = v
				}
			}
			if rawTG, ok := wh.Extra["telegram_channels"].(map[string]any); ok {
				if v, ok := rawTG["zero_login_ready"].(bool); ok {
					tgChannels["zero_login_ready"] = v
				}
				if v, ok := rawTG["web_preview_ready"].(bool); ok {
					tgChannels["web_preview_ready"] = v
				}
				if v, ok := rawTG["embed_ready"].(bool); ok {
					tgChannels["embed_ready"] = v
				}
				if v, ok := rawTG["bridge_count"].(float64); ok && v > 0 {
					tgChannels["bridge_ready"] = true
					if tgVaultBridgeCount == 0 {
						tgChannels["bridge_count"] = int(v)
					}
				}
				if v, ok := rawTG["cooldowns"]; ok {
					tgChannels["cooldowns"] = v
				}
			}
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"platforms":             out,
		"x_channels":            xChannels,
		"telegram_channels":     tgChannels,
		"default_proxy_set":     s.cfg.DefaultProxy != "",
		"alert_webhook_enabled": s.cfg.AlertWebhookURL != "",
	})
}

func (s *Server) handleWeChatSearch(w http.ResponseWriter, r *http.Request) {
	if s.worker == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "worker unavailable"})
		return
	}
	var in struct {
		Query string `json:"query"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&in); err != nil || strings.TrimSpace(in.Query) == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "query is required"})
		return
	}
	creds := s.sched.ResolveCredentials(r.Context(), "https://mp.weixin.qq.com")
	proxyURL := s.cfg.DefaultProxy
	if creds != nil && creds.ProxyURL != "" {
		proxyURL = creds.ProxyURL
	}
	resp, err := s.worker.WeChatSearch(r.Context(), workerclient.WeChatSearchRequest{
		Query:       strings.TrimSpace(in.Query),
		Credentials: creds,
		ProxyURL:    proxyURL,
	})
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (s *Server) handleDeleteCredential(w http.ResponseWriter, r *http.Request) {
	_ = s.store.DeleteCredential(r.Context(), r.PathValue("id"))
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// --- Stats, Presets, Search, Logs ---

func (s *Server) handleStats(w http.ResponseWriter, r *http.Request) {
	st, err := s.store.GetStats(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, st)
}

func (s *Server) handleListPresets(w http.ResponseWriter, r *http.Request) {
	presets, _ := recipe.LoadPresets(s.cfg.RecipesDir)
	if presets == nil {
		presets = []recipe.Recipe{}
	}
	type presetView struct {
		ID          string `json:"id"`
		Name        string `json:"name"`
		Description string `json:"description"`
		URL         string `json:"url"`
		MinLevel    string `json:"min_level"`
		Strategy    string `json:"strategy"`
		FullText    bool   `json:"full_text"`
		ProxyMedia  bool   `json:"proxy_media"`
		RecipeYAML  string `json:"recipe_yaml"`
	}
	out := make([]presetView, 0, len(presets))
	for _, p := range presets {
		yml, _ := p.ToYAML()
		out = append(out, presetView{
			ID:          p.ID,
			Name:        firstNonEmpty(p.Name, p.ID),
			Description: p.Description,
			URL:         p.Match.URL,
			MinLevel:    p.Fetch.MinLevel,
			Strategy:    p.Extract.Strategy,
			FullText:    p.Enrich.FullText,
			ProxyMedia:  p.Enrich.ProxyMedia,
			RecipeYAML:  yml,
		})
	}
	writeJSON(w, http.StatusOK, map[string]any{"presets": out})
}

func (s *Server) handleSearch(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	limit := parseIntQuery(r, "limit", 30)
	items, err := s.store.SearchItems(r.Context(), q, limit)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (s *Server) handleLogs(w http.ResponseWriter, r *http.Request) {
	srcID := r.URL.Query().Get("source_id")
	limit := parseIntQuery(r, "limit", 40)
	logs, err := s.store.ListFetchLogs(r.Context(), srcID, limit)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	sources, _ := s.store.ListSources(r.Context())
	nameMap := make(map[string]string, len(sources))
	for _, src := range sources {
		nameMap[src.ID] = src.Name
	}
	type enrichedLog struct {
		db.FetchLog
		SourceName string `json:"source_name,omitempty"`
	}
	out := make([]enrichedLog, 0, len(logs))
	for _, l := range logs {
		out = append(out, enrichedLog{FetchLog: l, SourceName: nameMap[l.SourceID]})
	}
	writeJSON(w, http.StatusOK, map[string]any{"logs": out})
}

// --- Helpers ---

func (s *Server) clampPollSec(sec int) int {
	minSec := max(60, int(s.cfg.MinPollInterval.Seconds()))
	maxSec := max(86400, int(s.cfg.MaxPollInterval.Seconds()))
	defSec := int(s.cfg.DefaultPollInterval.Seconds())
	if defSec <= 0 {
		defSec = 1800
	}
	if sec <= 0 {
		sec = defSec
	}
	if sec < minSec {
		return minSec
	}
	if sec > maxSec {
		return maxSec
	}
	return sec
}

func (s *Server) feedURLsFor(slug string) map[string]string {
	return map[string]string{
		"rss":  fmt.Sprintf("%s/feeds/%s.xml", s.cfg.PublicURL, slug),
		"atom": fmt.Sprintf("%s/feeds/%s.atom", s.cfg.PublicURL, slug),
		"json": fmt.Sprintf("%s/feeds/%s.json", s.cfg.PublicURL, slug),
	}
}

func splitSlugFormat(param string) (string, string) {
	switch {
	case strings.HasSuffix(param, ".xml"):
		return strings.TrimSuffix(param, ".xml"), "rss"
	case strings.HasSuffix(param, ".rss"):
		return strings.TrimSuffix(param, ".rss"), "rss"
	case strings.HasSuffix(param, ".atom"):
		return strings.TrimSuffix(param, ".atom"), "atom"
	case strings.HasSuffix(param, ".json"):
		return strings.TrimSuffix(param, ".json"), "json"
	default:
		return param, "rss"
	}
}

func parseIntQuery(r *http.Request, key string, def int) int {
	v := r.URL.Query().Get(key)
	if v == "" {
		return def
	}
	if n, err := strconv.Atoi(v); err == nil && n > 0 {
		return n
	}
	return def
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if strings.TrimSpace(v) != "" {
			return strings.TrimSpace(v)
		}
	}
	return ""
}

func hostOf(rawURL string) string {
	u, err := url.Parse(rawURL)
	if err != nil || u.Host == "" {
		return rawURL
	}
	return u.Host
}
