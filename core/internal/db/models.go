package db

import "time"

// SourceType enumerates supported ingestion channels.
type SourceType string

const (
	SourceTypeWeb        SourceType = "web"        // L0-L3 adaptive pull + Recipe
	SourceTypeNewsletter SourceType = "newsletter" // Built-in inbound SMTP / IMAP push
	SourceTypePush       SourceType = "push"       // Edge Companion / Webhook / External adapter push
)

// Source represents a managed RSS subscription source in RSSBar.
type Source struct {
	ID                string     `json:"id"`
	Slug              string     `json:"slug"`
	Name              string     `json:"name"`
	Description       string     `json:"description"`
	Type              SourceType `json:"type"`
	URL               string     `json:"url"`
	SiteURL           string     `json:"site_url"`
	IconURL           string     `json:"icon_url"`
	Tags              []string   `json:"tags"`
	Enabled           bool       `json:"enabled"`
	CurrentLevel      string     `json:"current_level"` // L0 | L1 | L2 | L3a | L3b | PUSH | SMTP
	RecipeYAML        string     `json:"recipe_yaml"`
	RecipeVersion     int        `json:"recipe_version"`
	AutoHeal          bool       `json:"auto_heal"`
	FullText          bool       `json:"full_text"`
	ProxyMedia        bool       `json:"proxy_media"`
	EgressProfile     string     `json:"egress_profile"` // direct | residential | custom
	InboundAddress    string     `json:"inbound_address,omitempty"`
	PushToken         string     `json:"push_token,omitempty"`
	ETag              string     `json:"etag,omitempty"`
	LastModified      string     `json:"last_modified,omitempty"`
	PollIntervalSec   int        `json:"poll_interval_sec"`
	NextFetchAt       time.Time  `json:"next_fetch_at"`
	LastFetchAt       *time.Time `json:"last_fetch_at,omitempty"`
	LastSuccessAt     *time.Time `json:"last_success_at,omitempty"`
	LastStatus        string     `json:"last_status"` // ok | not_modified | error | healing | pending
	LastError         string     `json:"last_error,omitempty"`
	LastLatencyMs     int64      `json:"last_latency_ms"`
	ConsecutiveErrors int        `json:"consecutive_errors"`
	ItemCount         int                `json:"item_count"`
	Translation       *SourceTranslation `json:"translation,omitempty"`
	CreatedAt         time.Time          `json:"created_at"`
	UpdatedAt         time.Time          `json:"updated_at"`
}

// Item represents a persisted, deduplicated article/post entry.
type Item struct {
	ID            string    `json:"id"`
	SourceID      string    `json:"source_id"`
	GUID          string    `json:"guid"`
	CanonicalURL  string    `json:"canonical_url"`
	Title         string    `json:"title"`
	Author        string    `json:"author,omitempty"`
	Summary       string    `json:"summary,omitempty"`
	ContentHTML   string    `json:"content_html,omitempty"`
	ContentText   string    `json:"content_text,omitempty"`
	ImageURL      string    `json:"image_url,omitempty"`
	EnclosureURL  string    `json:"enclosure_url,omitempty"`
	EnclosureType string    `json:"enclosure_type,omitempty"`
	Categories    []string  `json:"categories,omitempty"`
	ContentHash   string    `json:"content_hash"`
	PublishedAt   time.Time `json:"published_at"`
	FetchedAt     time.Time `json:"fetched_at"`
}

// RecipeVersion stores immutable history of Recipe changes for safe rollback.
type RecipeVersion struct {
	ID         int64     `json:"id"`
	SourceID   string    `json:"source_id"`
	Version    int       `json:"version"`
	RecipeYAML string    `json:"recipe_yaml"`
	Reason     string    `json:"reason"` // initial | manual | ai_synth | ai_heal | rollback
	CreatedAt  time.Time `json:"created_at"`
}

// Credential stores encrypted per-domain BYOC cookies/headers/proxy overrides.
type Credential struct {
	ID            string    `json:"id"`
	Domain        string    `json:"domain"`
	Label         string    `json:"label"`
	EncryptedBlob string    `json:"-"` // AES-256-GCM ciphertext
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

// CredentialPayload is decrypted on-demand before sending to the trusted worker.
type CredentialPayload struct {
	Cookies  string            `json:"cookies,omitempty"`
	Headers  map[string]string `json:"headers,omitempty"`
	ProxyURL string            `json:"proxy_url,omitempty"`
}

// FetchLog records observability telemetry per fetch or heal attempt.
type FetchLog struct {
	ID         int64     `json:"id"`
	SourceID   string    `json:"source_id"`
	Level      string    `json:"level"`
	Status     string    `json:"status"` // ok | not_modified | error | healed
	ItemsFound int       `json:"items_found"`
	ItemsNew   int       `json:"items_new"`
	LatencyMs  int64     `json:"latency_ms"`
	ErrorMsg   string    `json:"error_msg,omitempty"`
	CreatedAt  time.Time `json:"created_at"`
}

// VirtualFeed defines a smart aggregated/filtered feed derived from multiple sources.
type VirtualFeed struct {
	ID              string    `json:"id"`
	Slug            string    `json:"slug"`
	Name            string    `json:"name"`
	Description     string    `json:"description"`
	SourceIDs       []string  `json:"source_ids"`       // empty = all sources
	IncludeKeywords []string  `json:"include_keywords"` // OR match if non-empty
	ExcludeKeywords []string  `json:"exclude_keywords"` // exclude if matched
	Deduplicate     bool      `json:"deduplicate"`
	MaxItems        int       `json:"max_items"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// HourlyBucket summarizes fetch volume and newly discovered items for one clock hour.
type HourlyBucket struct {
	Hour        string `json:"hour"`
	OK          int    `json:"ok"`
	NotModified int    `json:"not_modified"`
	Error       int    `json:"error"`
	ItemsNew    int    `json:"items_new"`
}

// DashboardStats summarizes system health for the Web UI and /api/v1/stats.
type DashboardStats struct {
	TotalSources       int            `json:"total_sources"`
	HealthySources     int            `json:"healthy_sources"`
	ErrorSources       int            `json:"error_sources"`
	AuthExpiredSources int            `json:"auth_expired_sources"`
	TotalItems         int            `json:"total_items"`
	VirtualFeeds       int            `json:"virtual_feeds"`
	CredentialsCount   int            `json:"credentials_count"`
	NotModifiedRate24  float64        `json:"not_modified_rate_24h"`
	FetchesLast24h     int            `json:"fetches_last_24h"`
	HealsLast24h       int            `json:"heals_last_24h"`
	AvgLatencyMs24h    int64          `json:"avg_latency_ms_24h"`
	ItemsNew24h        int            `json:"items_new_24h"`
	HourlyActivity     []HourlyBucket `json:"hourly_activity"`
}

// TranslatorProvider enumerates supported translation backends.
const (
	TranslatorProviderLLM    = "llm"    // OpenAI-compatible LLM Chat Completions (DeepSeek, OpenAI, Gemini, OpenRouter, Ollama...)
	TranslatorProviderDeepL  = "deepl"  // DeepL Free (:fx), Pro, or custom DeepLX endpoint
	TranslatorProviderGoogle = "google" // Google Cloud Translation v2 (with API key) or free keyless endpoint
	TranslatorProviderAzure  = "azure"  // Microsoft Azure Translator v3
)

// TranslationMode controls how translated RSS entries are rendered.
const (
	TranslationModeBilingual      = "bilingual"       // Show both translated and original title/body
	TranslationModeTranslatedOnly = "translated_only" // Show translated title/body only
)

// Translator stores an encrypted translation API configuration.
type Translator struct {
	ID                string    `json:"id"`
	Name              string    `json:"name"`
	Provider          string    `json:"provider"` // llm | deepl | google | azure
	BaseURL           string    `json:"base_url"`
	Model             string    `json:"model"`
	EncryptedSecret   string    `json:"-"` // AES-256-GCM ciphertext of TranslatorSecret
	APIKeyHint        string    `json:"api_key_hint"`
	HasAPIKey         bool      `json:"has_api_key"`
	DefaultTargetLang string    `json:"default_target_lang"`
	SystemPrompt      string    `json:"system_prompt,omitempty"`
	IsDefault         bool      `json:"is_default"`
	CreatedAt         time.Time `json:"created_at"`
	UpdatedAt         time.Time `json:"updated_at"`
}

// TranslatorSecret holds sensitive credentials encrypted inside Translator.EncryptedSecret.
type TranslatorSecret struct {
	APIKey string `json:"api_key,omitempty"`
	Region string `json:"region,omitempty"` // Azure Cognitive Services region (optional)
}

// SourceTranslation controls per-source RSS translation preferences.
type SourceTranslation struct {
	SourceID      string    `json:"source_id"`
	Enabled       bool      `json:"enabled"`
	TranslatorID  string    `json:"translator_id"` // empty = use default translator
	TargetLang    string    `json:"target_lang"`   // e.g. zh-CN, zh-TW, en, ja, ko, fr, de, es
	Mode          string    `json:"mode"`          // bilingual | translated_only
	TranslateBody bool      `json:"translate_body"`
	UpdatedAt     time.Time `json:"updated_at"`
}

// ItemTranslation caches a translated version of a single item for a specific target language,
// preserving the original untouched article so switching bilingual <-> translated_only costs zero API calls.
type ItemTranslation struct {
	ItemID            string    `json:"item_id"`
	TargetLang        string    `json:"target_lang"`
	TranslatedTitle   string    `json:"translated_title"`
	TranslatedSummary string    `json:"translated_summary"`
	TranslatedHTML    string    `json:"translated_html"`
	BilingualHTML     string    `json:"bilingual_html"`
	TranslatedText    string    `json:"translated_text"`
	ProviderName      string    `json:"provider_name"`
	UpdatedAt         time.Time `json:"updated_at"`
}
