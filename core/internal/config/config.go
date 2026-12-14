package config

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

const DefaultInsecureSecret = "rssbar-dev-insecure-secret-change-in-prod"

// Config holds all runtime settings for the RSSBar Go Control Plane.
// Defaults are tuned for a 1C1G–1C2G VPS ("lite" profile).
type Config struct {
	Host            string
	Port            int
	Domain          string
	PublicURL       string
	PanelHTTPSOnly  bool
	TrustProxy      bool
	ProxySecret     string
	DBPath          string
	MediaCacheDir   string
	MediaCacheMaxMB int64

	AdminToken string
	SecretKey  string

	SMTPEnabled bool
	SMTPAddr    string
	SMTPDomain  string

	SchedulerEnabled    bool
	SchedulerTick       time.Duration
	L0Concurrency       int
	MaxConcurrentFetch  int
	DomainMinInterval   time.Duration
	DefaultPollInterval time.Duration
	MinPollInterval     time.Duration
	MaxPollInterval     time.Duration

	WorkerURL     string
	WorkerToken   string
	WorkerTimeout time.Duration

	RecipesDir          string
	DefaultProxy        string
	PluginsDir          string
	AlertWebhookURL     string
	AllowPrivateNetwork bool
}

// Load reads configuration from environment variables with safe lite-VPS defaults.
func Load() Config {
	domain := normalizeDomain(envStr("RSSBAR_DOMAIN", ""))
	defaultPublic := "http://localhost:8080"
	defaultSMTPDomain := "in.rss.local"
	if domain != "" {
		defaultPublic = "https://" + domain
		defaultSMTPDomain = "in." + domain
	}
	publicURL := strings.TrimRight(envStr("RSSBAR_PUBLIC_URL", defaultPublic), "/")
	return Config{
		Host:            envStr("RSSBAR_HOST", "0.0.0.0"),
		Port:            envInt("RSSBAR_PORT", 8080),
		Domain:          domain,
		PublicURL:       publicURL,
		PanelHTTPSOnly:  envBool("RSSBAR_PANEL_HTTPS_ONLY", false),
		TrustProxy:      envBool("RSSBAR_TRUST_PROXY", true),
		ProxySecret:     envStr("RSSBAR_PROXY_SECRET", ""),
		DBPath:          envStr("RSSBAR_DB_PATH", "./data/rssbar.db"),
		MediaCacheDir:   envStr("RSSBAR_MEDIA_CACHE_DIR", "./data/media_cache"),
		MediaCacheMaxMB: int64(envInt("RSSBAR_MEDIA_CACHE_MAX_MB", 256)),

		AdminToken: envStr("RSSBAR_ADMIN_TOKEN", ""),
		SecretKey:  envStr("RSSBAR_SECRET_KEY", DefaultInsecureSecret),

		SMTPEnabled: envBool("RSSBAR_SMTP_ENABLED", true),
		SMTPAddr:    envStr("RSSBAR_SMTP_ADDR", ":2525"),
		SMTPDomain:  envStr("RSSBAR_SMTP_DOMAIN", defaultSMTPDomain),

		SchedulerEnabled:    envBool("RSSBAR_SCHEDULER_ENABLED", true),
		SchedulerTick:       time.Duration(envInt("RSSBAR_SCHEDULER_TICK_SECONDS", 10)) * time.Second,
		L0Concurrency:       envInt("RSSBAR_L0_CONCURRENCY", 16),
		MaxConcurrentFetch:  envInt("RSSBAR_MAX_CONCURRENT_FETCHES", 6),
		DomainMinInterval:   time.Duration(envInt("RSSBAR_DOMAIN_MIN_INTERVAL_SECONDS", 3)) * time.Second,
		DefaultPollInterval: time.Duration(envInt("RSSBAR_DEFAULT_POLL_MINUTES", 30)) * time.Minute,
		MinPollInterval:     time.Duration(envInt("RSSBAR_MIN_POLL_MINUTES", 1)) * time.Minute,
		MaxPollInterval:     time.Duration(envInt("RSSBAR_MAX_POLL_MINUTES", 1440)) * time.Minute,

		WorkerURL:     strings.TrimRight(envStr("RSSBAR_WORKER_URL", "http://127.0.0.1:8001"), "/"),
		WorkerToken:   envStr("RSSBAR_WORKER_TOKEN", ""),
		WorkerTimeout: time.Duration(envInt("RSSBAR_WORKER_TIMEOUT_SECONDS", 45)) * time.Second,

		RecipesDir:          envStr("RSSBAR_RECIPES_DIR", "./recipes"),
		DefaultProxy:        envStr("DEFAULT_RESIDENTIAL_PROXY", ""),
		PluginsDir:          envStr("RSSBAR_PLUGINS_DIR", "./plugins"),
		AlertWebhookURL:     envStr("RSSBAR_ALERT_WEBHOOK_URL", ""),
		AllowPrivateNetwork: envBool("RSSBAR_ALLOW_PRIVATE_NETWORK", false),
	}
}

// IsWeakSecret reports whether key is empty or still set to a known placeholder default.
func IsWeakSecret(key string) bool {
	k := strings.TrimSpace(key)
	switch k {
	case "", DefaultInsecureSecret, "change-me-in-production", "change-me-to-a-32-char-random-secret-key":
		return true
	}
	return len(k) < 16
}

// EnsureSecretKey enforces a strong cryptographic key in production (PanelHTTPSOnly=true)
// and auto-generates a persistent 0600 key next to the SQLite database in local dev mode.
func EnsureSecretKey(cfg *Config) error {
	if !IsWeakSecret(cfg.SecretKey) {
		return nil
	}
	if cfg.PanelHTTPSOnly {
		return errors.New("RSSBAR_SECRET_KEY must be set to a strong random value (>=16 chars) when RSSBAR_PANEL_HTTPS_ONLY=true")
	}
	if cfg.DBPath != "" && cfg.DBPath != ":memory:" && !strings.HasPrefix(cfg.DBPath, "file:") {
		dir := filepath.Dir(cfg.DBPath)
		keyPath := filepath.Join(dir, ".rssbar_secret")
		if raw, err := os.ReadFile(keyPath); err == nil {
			if existing := strings.TrimSpace(string(raw)); !IsWeakSecret(existing) {
				cfg.SecretKey = existing
				return nil
			}
		}
		var buf [32]byte
		if _, err := rand.Read(buf[:]); err == nil {
			gen := hex.EncodeToString(buf[:])
			if os.MkdirAll(dir, 0o755) == nil {
				_ = os.WriteFile(keyPath, []byte(gen+"\n"), 0o600)
			}
			cfg.SecretKey = gen
			return nil
		}
	}
	var buf [32]byte
	_, _ = rand.Read(buf[:])
	cfg.SecretKey = hex.EncodeToString(buf[:])
	return nil
}

func normalizeDomain(raw string) string {
	d := strings.ToLower(strings.TrimSpace(raw))
	d = strings.TrimPrefix(d, "https://")
	d = strings.TrimPrefix(d, "http://")
	if idx := strings.IndexByte(d, '/'); idx >= 0 {
		d = d[:idx]
	}
	if idx := strings.IndexByte(d, ':'); idx >= 0 {
		d = d[:idx]
	}
	return strings.Trim(d, ".")
}

func envStr(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && strings.TrimSpace(v) != "" {
		return strings.TrimSpace(v)
	}
	return fallback
}

func envInt(key string, fallback int) int {
	v := envStr(key, "")
	if v == "" {
		return fallback
	}
	n, err := strconv.Atoi(v)
	if err != nil {
		return fallback
	}
	return n
}

func envBool(key string, fallback bool) bool {
	v := strings.ToLower(envStr(key, ""))
	if v == "" {
		return fallback
	}
	return v == "1" || v == "true" || v == "yes" || v == "on"
}
