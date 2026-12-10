package recipe

import (
	"path/filepath"
	"testing"
)

func TestLoadAllPresetRecipes(t *testing.T) {
	dir := filepath.Join("..", "..", "..", "recipes")
	presets, err := LoadPresets(dir)
	if err != nil {
		t.Fatalf("LoadPresets failed: %v", err)
	}
	if len(presets) < 5 {
		t.Fatalf("expected at least 5 valid preset recipes, got %d", len(presets))
	}
	for _, p := range presets {
		if err := p.Validate(); err != nil {
			t.Errorf("preset %q invalid: %v", p.ID, err)
		}
		yml, err := p.ToYAML()
		if err != nil || yml == "" {
			t.Errorf("preset %q failed ToYAML: %v", p.ID, err)
		}
	}
}
