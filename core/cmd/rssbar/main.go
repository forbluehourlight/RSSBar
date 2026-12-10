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

	store, err := db.Open(cfg.DBPath)
	if err != nil {
		log.Fatalf("[core] failed to open SQLite store (%s): %v", cfg.DBPath, err)
	}
	defer store.Close()

	vault := crypto.NewVault(cfg.SecretKey)
	mediaProxy := media.NewProxy(vault, cfg.PublicURL, cfg.MediaCacheDir, cfg.MediaCacheMaxMB)
	l0 := ingest.NewL0Fetcher()
	smtpSrv := ingest.NewNewsletterServer(store, cfg.SMTPAddr, cfg.SMTPDomain)
	worker := workerclient.New(cfg.WorkerURL, cfg.WorkerToken, cfg.WorkerTimeout)
	sched := scheduler.New(cfg, store, vault, l0, worker)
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
	log.Printf("[core] goodbye")
}
