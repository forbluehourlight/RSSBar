package workerclient

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/db"
)

// Client communicates with the Python Extraction & AI Worker over HTTP.
type Client struct {
	baseURL    string
	token      string
	httpClient *http.Client
}

func New(baseURL, token string, timeout time.Duration) *Client {
	if timeout <= 0 {
		timeout = 45 * time.Second
	}
	transport := &http.Transport{
		DialContext: (&net.Dialer{
			Timeout:   5 * time.Second,
			KeepAlive: 60 * time.Second,
		}).DialContext,
		MaxIdleConns:          64,
		MaxIdleConnsPerHost:   32,
		IdleConnTimeout:       90 * time.Second,
		ExpectContinueTimeout: 1 * time.Second,
	}
	return &Client{
		baseURL: strings.TrimRight(baseURL, "/"),
		token:   token,
		httpClient: &http.Client{
			Timeout:   timeout,
			Transport: transport,
		},
	}
}

// WorkerItem mirrors an extracted feed item returned by the Python worker.
type WorkerItem struct {
	GUID          string   `json:"guid,omitempty"`
	CanonicalURL  string   `json:"canonical_url,omitempty"`
	Title         string   `json:"title"`
	Author        string   `json:"author,omitempty"`
	Summary       string   `json:"summary,omitempty"`
	ContentHTML   string   `json:"content_html,omitempty"`
	ContentText   string   `json:"content_text,omitempty"`
	ImageURL      string   `json:"image_url,omitempty"`
	EnclosureURL  string   `json:"enclosure_url,omitempty"`
	EnclosureType string   `json:"enclosure_type,omitempty"`
	Categories    []string `json:"categories,omitempty"`
	PublishedAt   string   `json:"published_at,omitempty"`
}

func (wi WorkerItem) ToDBItem() db.Item {
	pub := time.Now().UTC()
	if wi.PublishedAt != "" {
		for _, layout := range []string{time.RFC3339, time.RFC3339Nano, "2006-01-02 15:04:05", "2006-01-02"} {
			if t, err := time.Parse(layout, wi.PublishedAt); err == nil {
				pub = t.UTC()
				break
			}
		}
	}
	return db.Item{
		GUID:          wi.GUID,
		CanonicalURL:  wi.CanonicalURL,
		Title:         wi.Title,
		Author:        wi.Author,
		Summary:       wi.Summary,
		ContentHTML:   wi.ContentHTML,
		ContentText:   wi.ContentText,
		ImageURL:      wi.ImageURL,
		EnclosureURL:  wi.EnclosureURL,
		EnclosureType: wi.EnclosureType,
		Categories:    wi.Categories,
		PublishedAt:   pub,
	}
}

// FetchRequest invokes the Python L1-L3 fetcher + deterministic/adaptive extractor.
type FetchRequest struct {
	URL          string                `json:"url"`
	RecipeYAML   string                `json:"recipe_yaml"`
	ETag         string                `json:"etag,omitempty"`
	LastModified string                `json:"last_modified,omitempty"`
	FullText     bool                  `json:"full_text"`
	Credentials  *db.CredentialPayload `json:"credentials,omitempty"`
	ProxyURL     string                `json:"proxy_url,omitempty"`
}

type FetchResponse struct {
	Status            string       `json:"status"` // ok | not_modified | auth_expired | error
	LevelUsed         string       `json:"level_used"`
	ETag              string       `json:"etag,omitempty"`
	LastModified      string       `json:"last_modified,omitempty"`
	UpdatedRecipeYAML string       `json:"updated_recipe_yaml,omitempty"` // populated if adaptive fingerprint updated
	AdaptiveRelocated bool         `json:"adaptive_relocated,omitempty"`
	AuthExpired       bool         `json:"auth_expired,omitempty"`
	Items             []WorkerItem `json:"items"`
	Error             string       `json:"error,omitempty"`
	LatencyMs         int64        `json:"latency_ms"`
}

// DiscoverRequest triggers One-Click URL-to-RSS (Protocol Probe -> L1/L2 -> Deterministic / Optional AI Recipe Synthesis).
type DiscoverRequest struct {
	URL                   string                `json:"url"`
	Hint                  string                `json:"hint,omitempty"`
	MinLevel              string                `json:"min_level,omitempty"`
	FullText              bool                  `json:"full_text"`
	ProxyMedia            bool                  `json:"proxy_media"`
	Credentials           *db.CredentialPayload `json:"credentials,omitempty"`
	ProxyURL              string                `json:"proxy_url,omitempty"`
	PrefetchedHTML        string                `json:"prefetched_html,omitempty"`
	PrefetchedFinalURL    string                `json:"prefetched_final_url,omitempty"`
	PrefetchedContentType string                `json:"prefetched_content_type,omitempty"`
}

type DiscoverResponse struct {
	Name            string       `json:"name"`
	Description     string       `json:"description"`
	SiteURL         string       `json:"site_url"`
	LevelUsed       string       `json:"level_used"`
	Strategy        string       `json:"strategy"`
	UsedAI          bool         `json:"used_ai"`
	AuthExpired     bool         `json:"auth_expired,omitempty"`
	RecipeYAML      string       `json:"recipe_yaml"`
	PreviewItems    []WorkerItem `json:"preview_items"`
	ValidationNotes []string     `json:"validation_notes,omitempty"`
	Error           string       `json:"error,omitempty"`
}

// HealRequest asks the AI Self-Healing loop to repair a broken Recipe.
type HealRequest struct {
	URL           string                `json:"url"`
	OldRecipeYAML string                `json:"old_recipe_yaml"`
	FailureReason string                `json:"failure_reason"`
	Credentials   *db.CredentialPayload `json:"credentials,omitempty"`
	ProxyURL      string                `json:"proxy_url,omitempty"`
}

type HealResponse struct {
	Healed          bool         `json:"healed"`
	UsedAI          bool         `json:"used_ai"`
	LevelUsed       string       `json:"level_used"`
	NewRecipeYAML   string       `json:"new_recipe_yaml"`
	PreviewItems    []WorkerItem `json:"preview_items"`
	ValidationNotes []string     `json:"validation_notes,omitempty"`
	Error           string       `json:"error,omitempty"`
}

// FullTextRequest extracts clean article body HTML/text via Trafilatura / Readability.
type FullTextRequest struct {
	URL string `json:"url"`
	// SourceURL is the subscription's own site; the worker only attaches Credentials to same-site article URLs.
	SourceURL   string                `json:"source_url,omitempty"`
	Credentials *db.CredentialPayload `json:"credentials,omitempty"`
	ProxyURL    string                `json:"proxy_url,omitempty"`
}

type FullTextResponse struct {
	URL         string `json:"url"`
	Title       string `json:"title,omitempty"`
	Author      string `json:"author,omitempty"`
	PublishedAt string `json:"published_at,omitempty"`
	ImageURL    string `json:"image_url,omitempty"`
	ContentHTML string `json:"content_html,omitempty"`
	ContentText string `json:"content_text,omitempty"`
	Extractor   string `json:"extractor,omitempty"`
	Error       string `json:"error,omitempty"`
}

type BatchFullTextRequest struct {
	URLs []string `json:"urls"`
	// SourceURL is the subscription's own site; the worker only attaches Credentials to same-site article URLs.
	SourceURL      string                `json:"source_url,omitempty"`
	Credentials    *db.CredentialPayload `json:"credentials,omitempty"`
	ProxyURL       string                `json:"proxy_url,omitempty"`
	MaxConcurrency int                   `json:"max_concurrency,omitempty"`
}

type BatchFullTextResponse struct {
	Results []FullTextResponse `json:"results"`
}

type WeChatSearchRequest struct {
	Query       string                `json:"query"`
	Credentials *db.CredentialPayload `json:"credentials,omitempty"`
	ProxyURL    string                `json:"proxy_url,omitempty"`
}

type WeChatAccountInfo struct {
	FakeID       string `json:"fakeid"`
	Nickname     string `json:"nickname"`
	Alias        string `json:"alias"`
	RoundHeadImg string `json:"round_head_img"`
	Signature    string `json:"signature"`
}

type WeChatSearchResponse struct {
	OK          bool                `json:"ok"`
	AuthExpired bool                `json:"auth_expired,omitempty"`
	Error       string              `json:"error,omitempty"`
	Accounts    []WeChatAccountInfo `json:"accounts"`
}

// VisualSnapshotRequest fetches & sanitizes a target web page for visual element picking.
type VisualSnapshotRequest struct {
	URL         string                `json:"url"`
	MinLevel    string                `json:"min_level,omitempty"`
	Credentials *db.CredentialPayload `json:"credentials,omitempty"`
	ProxyURL    string                `json:"proxy_url,omitempty"`
	AutoSuggest bool                  `json:"auto_suggest"`
}

type VisualSnapshotResponse struct {
	OK                    bool                         `json:"ok"`
	URL                   string                       `json:"url"`
	FinalURL              string                       `json:"final_url"`
	Title                 string                       `json:"title"`
	Description           string                       `json:"description"`
	LevelUsed             string                       `json:"level_used"`
	StatusCode            int                          `json:"status_code"`
	SnapshotHTML          string                       `json:"snapshot_html"`
	RawHTML               string                       `json:"raw_html"`
	SuggestedItemSelector string                       `json:"suggested_item_selector,omitempty"`
	SuggestedFields       map[string]map[string]string `json:"suggested_fields,omitempty"`
	SuggestedItems        []WorkerItem                 `json:"suggested_items,omitempty"`
	SuggestedRecipeYAML   string                       `json:"suggested_recipe_yaml,omitempty"`
	Warnings              []string                     `json:"warnings,omitempty"`
	Error                 string                       `json:"error,omitempty"`
	LatencyMs             int64                        `json:"latency_ms"`
}

// VisualExtractRequest evaluates user-selected CSS selectors against raw HTML and builds a fingerprinted recipe.
type VisualExtractRequest struct {
	URL          string                       `json:"url"`
	FinalURL     string                       `json:"final_url,omitempty"`
	RawHTML      string                       `json:"raw_html,omitempty"`
	Name         string                       `json:"name,omitempty"`
	Description  string                       `json:"description,omitempty"`
	LevelUsed    string                       `json:"level_used,omitempty"`
	ItemSelector string                       `json:"item_selector"`
	Fields       map[string]map[string]string `json:"fields"`
	FullText     bool                         `json:"full_text"`
	ProxyMedia   bool                         `json:"proxy_media"`
	MaxItems     int                          `json:"max_items,omitempty"`
	Credentials  *db.CredentialPayload        `json:"credentials,omitempty"`
	ProxyURL     string                       `json:"proxy_url,omitempty"`
}

type VisualExtractResponse struct {
	OK         bool         `json:"ok"`
	Items      []WorkerItem `json:"items"`
	RecipeYAML string       `json:"recipe_yaml"`
	Warnings   []string     `json:"warnings,omitempty"`
	Error      string       `json:"error,omitempty"`
	LatencyMs  int64        `json:"latency_ms"`
}

// HealthResponse reflects worker capabilities & active escalation tiers.
type HealthResponse struct {
	Status          string         `json:"status"`
	Profile         string         `json:"profile"`
	LLMConfigured   bool           `json:"llm_configured"`
	LLMModel        string         `json:"llm_model,omitempty"`
	AvailableLevels []string       `json:"available_levels"`
	Extra           map[string]any `json:"extra,omitempty"`
}

func (c *Client) postJSON(ctx context.Context, path string, in any, out any) error {
	raw, err := json.Marshal(in)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+path, bytes.NewReader(raw))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	// Tell the worker how long we will wait so it can finish (or return partial results) before we give up,
	// instead of leaving orphaned upstream/browser work running after this call times out.
	if budget := c.callBudget(ctx); budget > 0 {
		req.Header.Set(BudgetHeader, strconv.FormatInt(budget.Milliseconds(), 10))
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("worker call %s: %w", path, err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 16*1024*1024))
	if err != nil {
		return err
	}
	if resp.StatusCode >= 400 {
		return fmt.Errorf("worker %s returned HTTP %d: %s", path, resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return json.Unmarshal(body, out)
}

// BudgetHeader carries the caller's remaining wait budget (milliseconds) to the worker.
const BudgetHeader = "X-RSSBar-Budget-Ms"

func (c *Client) callBudget(ctx context.Context) time.Duration {
	budget := c.httpClient.Timeout
	if dl, ok := ctx.Deadline(); ok {
		if rem := time.Until(dl); budget <= 0 || rem < budget {
			budget = rem
		}
	}
	return budget
}

func (c *Client) Fetch(ctx context.Context, req FetchRequest) (*FetchResponse, error) {
	var resp FetchResponse
	if err := c.postJSON(ctx, "/v1/fetch", req, &resp); err != nil {
		return nil, err
	}
	return &resp, nil
}

func (c *Client) Discover(ctx context.Context, req DiscoverRequest) (*DiscoverResponse, error) {
	var resp DiscoverResponse
	if err := c.postJSON(ctx, "/v1/discover", req, &resp); err != nil {
		return nil, err
	}
	return &resp, nil
}

func (c *Client) Heal(ctx context.Context, req HealRequest) (*HealResponse, error) {
	var resp HealResponse
	if err := c.postJSON(ctx, "/v1/heal", req, &resp); err != nil {
		return nil, err
	}
	return &resp, nil
}

func (c *Client) FullText(ctx context.Context, req FullTextRequest) (*FullTextResponse, error) {
	var resp FullTextResponse
	if err := c.postJSON(ctx, "/v1/fulltext", req, &resp); err != nil {
		return nil, err
	}
	return &resp, nil
}

func (c *Client) FullTextBatch(ctx context.Context, req BatchFullTextRequest) (*BatchFullTextResponse, error) {
	var resp BatchFullTextResponse
	if err := c.postJSON(ctx, "/v1/fulltext/batch", req, &resp); err != nil {
		return nil, err
	}
	return &resp, nil
}

func (c *Client) WeChatSearch(ctx context.Context, req WeChatSearchRequest) (*WeChatSearchResponse, error) {
	var resp WeChatSearchResponse
	if err := c.postJSON(ctx, "/v1/social/wechat/search", req, &resp); err != nil {
		return nil, err
	}
	return &resp, nil
}

func (c *Client) VisualSnapshot(ctx context.Context, req VisualSnapshotRequest) (*VisualSnapshotResponse, error) {
	var resp VisualSnapshotResponse
	if err := c.postJSON(ctx, "/v1/visual/snapshot", req, &resp); err != nil {
		return nil, err
	}
	return &resp, nil
}

func (c *Client) VisualExtract(ctx context.Context, req VisualExtractRequest) (*VisualExtractResponse, error) {
	var resp VisualExtractResponse
	if err := c.postJSON(ctx, "/v1/visual/extract", req, &resp); err != nil {
		return nil, err
	}
	return &resp, nil
}

func (c *Client) Health(ctx context.Context) (*HealthResponse, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.baseURL+"/health", nil)
	if err != nil {
		return nil, err
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("worker health HTTP %d", resp.StatusCode)
	}
	var hr HealthResponse
	if err := json.NewDecoder(resp.Body).Decode(&hr); err != nil {
		return nil, err
	}
	return &hr, nil
}
