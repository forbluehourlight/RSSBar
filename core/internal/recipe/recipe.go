package recipe

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"gopkg.in/yaml.v3"
)

// Recipe is the declarative, AI-synthesizable and self-healing extraction blueprint
// that replaces brittle hand-coded JS routes.
type Recipe struct {
	ID          string      `yaml:"id" json:"id"`
	Name        string      `yaml:"name,omitempty" json:"name,omitempty"`
	Description string      `yaml:"description,omitempty" json:"description,omitempty"`
	Version     int         `yaml:"version" json:"version"`
	Match       MatchSpec   `yaml:"match" json:"match"`
	Fetch       FetchSpec   `yaml:"fetch" json:"fetch"`
	Extract     ExtractSpec `yaml:"extract" json:"extract"`
	Enrich      EnrichSpec  `yaml:"enrich" json:"enrich"`
	Health      HealthSpec  `yaml:"health" json:"health"`
}

type MatchSpec struct {
	URL     string   `yaml:"url" json:"url"`
	Domains []string `yaml:"domains,omitempty" json:"domains,omitempty"`
}

type FetchSpec struct {
	// MinLevel specifies escalation start: L0 | L1 | L2 | L3a | L3b
	MinLevel string `yaml:"min_level" json:"min_level"`
	// MaxLevel caps escalation to protect low-RAM VPSes: L0 | L1 | L2 | L3a | L3b
	MaxLevel     string            `yaml:"max_level,omitempty" json:"max_level,omitempty"`
	TLSProfile   string            `yaml:"tls_profile,omitempty" json:"tls_profile,omitempty"`
	Egress       string            `yaml:"egress,omitempty" json:"egress,omitempty"` // direct | residential | proxy:<url>
	PollInterval string            `yaml:"poll_interval,omitempty" json:"poll_interval,omitempty"`
	Headers      map[string]string `yaml:"headers,omitempty" json:"headers,omitempty"`
	WaitSelector string            `yaml:"wait_selector,omitempty" json:"wait_selector,omitempty"`
	XHRPattern   string            `yaml:"xhr_pattern,omitempty" json:"xhr_pattern,omitempty"`
}

type ExtractSpec struct {
	// Strategy: native_feed | sitemap | hydration_json | xhr_intercept | adaptive_dom | json_api
	Strategy     string                        `yaml:"strategy" json:"strategy"`
	Source       string                        `yaml:"source,omitempty" json:"source,omitempty"`               // e.g. __NEXT_DATA__, __NUXT__, ld+json
	ItemsPath    string                        `yaml:"items_path,omitempty" json:"items_path,omitempty"`       // JSONPath for JSON strategies
	ItemSelector string                        `yaml:"item_selector,omitempty" json:"item_selector,omitempty"` // CSS selector for DOM strategies
	Fields       map[string]FieldRule          `yaml:"fields,omitempty" json:"fields,omitempty"`
	Fingerprints map[string]ElementFingerprint `yaml:"fingerprints,omitempty" json:"fingerprints,omitempty"`
	Options      map[string]string             `yaml:"options,omitempty" json:"options,omitempty"`
	// Timezone for dates without an explicit offset, e.g. "Asia/Shanghai" or "+08:00" (worker default: page language).
	Timezone string `yaml:"timezone,omitempty" json:"timezone,omitempty"`
}

type FieldRule struct {
	Path     string `yaml:"path,omitempty" json:"path,omitempty"`         // JSONPath or CSS selector
	Attr     string `yaml:"attr,omitempty" json:"attr,omitempty"`         // e.g. href, src, datetime, content
	Template string `yaml:"template,omitempty" json:"template,omitempty"` // e.g. "https://example.com{{value}}"
	Regex    string `yaml:"regex,omitempty" json:"regex,omitempty"`
	Constant string `yaml:"constant,omitempty" json:"constant,omitempty"`
}

// ElementFingerprint stores multi-dimensional structural signatures (Scrapling-inspired)
// allowing deterministic self-relocation when CSS class hashes change.
type ElementFingerprint struct {
	Tag          string            `yaml:"tag,omitempty" json:"tag,omitempty"`
	Classes      []string          `yaml:"classes,omitempty" json:"classes,omitempty"`
	AttrKeys     []string          `yaml:"attr_keys,omitempty" json:"attr_keys,omitempty"`
	ParentTags   []string          `yaml:"parent_tags,omitempty" json:"parent_tags,omitempty"`
	SiblingCount int               `yaml:"sibling_count,omitempty" json:"sibling_count,omitempty"`
	AvgTextLen   int               `yaml:"avg_text_len,omitempty" json:"avg_text_len,omitempty"`
	HasLink      bool              `yaml:"has_link,omitempty" json:"has_link,omitempty"`
	Extra        map[string]string `yaml:"extra,omitempty" json:"extra,omitempty"`
}

type EnrichSpec struct {
	FullText    bool   `yaml:"full_text" json:"full_text"`
	Extractor   string `yaml:"extractor,omitempty" json:"extractor,omitempty"` // trafilatura | readability | auto
	ProxyMedia  bool   `yaml:"proxy_media" json:"proxy_media"`
	MaxItems    int    `yaml:"max_items,omitempty" json:"max_items,omitempty"`
	SummaryOnly bool   `yaml:"summary_only,omitempty" json:"summary_only,omitempty"`
}

type HealthSpec struct {
	MinItems            int  `yaml:"min_items" json:"min_items"`
	AutoHeal            bool `yaml:"auto_heal" json:"auto_heal"`
	FailThresholdToHeal int  `yaml:"fail_threshold_to_heal,omitempty" json:"fail_threshold_to_heal,omitempty"`
}

// Normalize fills sensible defaults on a Recipe.
func (r *Recipe) Normalize() {
	if r.Version <= 0 {
		r.Version = 1
	}
	if r.Fetch.MinLevel == "" {
		r.Fetch.MinLevel = "L0"
	}
	if r.Fetch.MaxLevel == "" {
		r.Fetch.MaxLevel = "L3a"
	}
	if r.Fetch.TLSProfile == "" {
		r.Fetch.TLSProfile = "chrome124"
	}
	if r.Fetch.Egress == "" {
		r.Fetch.Egress = "direct"
	}
	if r.Fetch.PollInterval == "" {
		r.Fetch.PollInterval = "adaptive"
	}
	if r.Enrich.Extractor == "" {
		r.Enrich.Extractor = "trafilatura"
	}
	if r.Enrich.MaxItems <= 0 {
		r.Enrich.MaxItems = 30
	}
	if r.Health.MinItems <= 0 {
		r.Health.MinItems = 1
	}
	if r.Health.FailThresholdToHeal <= 0 {
		r.Health.FailThresholdToHeal = 2
	}
}

// Validate checks structural invariants of a Recipe.
func (r *Recipe) Validate() error {
	if strings.TrimSpace(r.Match.URL) == "" {
		return errors.New("recipe.match.url is required")
	}
	switch r.Extract.Strategy {
	case "native_feed", "sitemap", "hydration_json", "xhr_intercept", "adaptive_dom", "json_api", "social_adapter":
	default:
		return fmt.Errorf("unsupported extract.strategy: %q", r.Extract.Strategy)
	}
	if r.Extract.Strategy == "adaptive_dom" && strings.TrimSpace(r.Extract.ItemSelector) == "" {
		return errors.New("recipe.extract.item_selector is required for adaptive_dom")
	}
	if (r.Extract.Strategy == "hydration_json" || r.Extract.Strategy == "xhr_intercept" || r.Extract.Strategy == "json_api") &&
		strings.TrimSpace(r.Extract.ItemsPath) == "" {
		return errors.New("recipe.extract.items_path is required for JSON extraction strategies")
	}
	return nil
}

// ParseYAML parses and normalizes a YAML Recipe.
func ParseYAML(raw string) (*Recipe, error) {
	var r Recipe
	if err := yaml.Unmarshal([]byte(raw), &r); err != nil {
		return nil, err
	}
	r.Normalize()
	if err := r.Validate(); err != nil {
		return nil, err
	}
	return &r, nil
}

// ToYAML serializes a Recipe to clean YAML.
func (r *Recipe) ToYAML() (string, error) {
	out, err := yaml.Marshal(r)
	if err != nil {
		return "", err
	}
	return string(out), nil
}

// LoadPresets loads all *.yaml / *.yml preset recipes from a directory.
func LoadPresets(dir string) ([]Recipe, error) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}
	var out []Recipe
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		ext := strings.ToLower(filepath.Ext(entry.Name()))
		if ext != ".yaml" && ext != ".yml" {
			continue
		}
		data, err := os.ReadFile(filepath.Join(dir, entry.Name()))
		if err != nil {
			continue
		}
		r, err := ParseYAML(string(data))
		if err != nil {
			continue
		}
		out = append(out, *r)
	}
	return out, nil
}
