package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/api"
	"github.com/forbluehourlight/RSSBar/core/internal/config"
	"github.com/forbluehourlight/RSSBar/core/internal/crypto"
	"github.com/forbluehourlight/RSSBar/core/internal/db"
	"github.com/forbluehourlight/RSSBar/core/internal/ingest"
	"github.com/forbluehourlight/RSSBar/core/internal/media"
	"github.com/forbluehourlight/RSSBar/core/internal/plugin"
	"github.com/forbluehourlight/RSSBar/core/internal/scheduler"
	"github.com/forbluehourlight/RSSBar/core/internal/ui"
	"github.com/forbluehourlight/RSSBar/core/internal/workerclient"
)

func main() {
	cfg := config.Load()
	if err := config.EnsureSecretKey(&cfg); err != nil {
		log.Fatalf("[core] security configuration error: %v", err)
	}

	store, err := db.Open(cfg.DBPath)
	if err != nil {
		log.Fatalf("[core] failed to open SQLite store (%s): %v", cfg.DBPath, err)
	}
	defer store.Close()

	// One-time data repair: older builds let generic self-heal overwrite social adapter recipes (X profiles then
	// ingested the logged-out page footer). Runs before the scheduler so the next poll uses the platform adapter.
	if restored, err := store.RestoreHealedSocialRecipes(context.Background()); err != nil {
		log.Printf("[core] restoring healed social adapter recipes failed: %v", err)
	} else if len(restored) > 0 {
		log.Printf("[core] restored social adapter recipe and purged healed items for %d source(s): %v", len(restored), restored)
	}

	vault := crypto.NewVault(cfg.SecretKey)
	mediaProxy := media.NewProxy(vault, cfg.PublicURL, cfg.MediaCacheDir, cfg.MediaCacheMaxMB)
	mediaProxy.SetAllowPrivateNet(cfg.AllowPrivateNetwork)
	l0 := ingest.NewL0Fetcher()
	l0.SetAllowPrivateNet(cfg.AllowPrivateNetwork)
	smtpSrv := ingest.NewNewsletterServer(store, cfg.SMTPAddr, cfg.SMTPDomain)
	worker := workerclient.New(cfg.WorkerURL, cfg.WorkerToken, cfg.WorkerTimeout)
	sched := scheduler.New(cfg, store, vault, l0, worker)
	sched.SetMediaProxy(mediaProxy)
	smtpSrv.SetOnItemIngested(func(sourceID string, inserted int) {
		sched.EnqueueTranslate(sourceID, min(inserted, 5))
	})
	plugins := plugin.NewManager(cfg.PluginsDir)

	srv := api.NewServer(cfg, store, vault, mediaProxy, l0, smtpSrv, worker, sched, plugins, ui.FS())

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	if cfg.SchedulerEnabled {
		go sched.Start(ctx)
	}

	if cfg.SMTPEnabled {
		go func() {
			if err := smtpSrv.Start(); err != nil {
				log.Printf("[smtp] server stopped: %v", err)
			}
		}()
	}

	addr := fmt.Sprintf("%s:%d", cfg.Host, cfg.Port)
	httpServer := &http.Server{
		Addr:              addr,
		Handler:           srv.Handler(),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      120 * time.Second,
		IdleTimeout:       90 * time.Second,
		MaxHeaderBytes:    1 << 20,
	}

	go func() {
		log.Printf("[core] RSSBar control plane listening on http://%s (public=%s, domain=%s, panel_https_only=%v, proxy_secret=%v, db=%s)",
			addr, cfg.PublicURL, cfg.Domain, cfg.PanelHTTPSOnly, cfg.ProxySecret != "", cfg.DBPath)
		if cfg.PanelHTTPSOnly && cfg.AdminToken == "" {
			log.Printf("[core][WARN] RSSBAR_PANEL_HTTPS_ONLY is enabled but RSSBAR_ADMIN_TOKEN is empty — set a strong token in .env!")
		}
		if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("[core] HTTP server error: %v", err)
		}
	}()

	<-ctx.Done()
	log.Printf("[core] shutting down gracefully...")

	shutCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = httpServer.Shutdown(shutCtx)
	if cfg.SMTPEnabled {
		_ = smtpSrv.Close()
	}
	// Drain tracked background tasks cleanly before closing SQLite.
	drainDone := make(chan struct{})
	go func() {
		srv.Wait()
		sched.Wait()
		close(drainDone)
	}()
	select {
	case <-drainDone:
	case <-shutCtx.Done():
	}
	log.Printf("[core] goodbye")
}
