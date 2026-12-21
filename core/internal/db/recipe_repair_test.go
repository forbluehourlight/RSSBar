package db

import (
	"context"
	"strings"
	"testing"
	"time"
)

const socialXRecipe = "id: x-profile-khazix0918\nversion: 1\nmatch:\n  url: https://x.com/Khazix0918\n  domains: [x.com]\n" +
	"fetch:\n  min_level: L1\nextract:\n  strategy: social_adapter\n  source: x:profile:Khazix0918\n"

const healedFooterRecipe = "id: healed\nversion: 1\nmatch:\n  url: https://x.com/Khazix0918\nfetch:\n  min_level: L1\n" +
	"extract:\n  strategy: adaptive_dom\n  item_selector: p.errorFooter > a\n"

func newHealedXSource(t *testing.T, store *Store) *Source {
	t.Helper()
	ctx := context.Background()
	src := &Source{Name: "数字生命卡兹克 (@Khazix0918) / X", Type: SourceTypeWeb, URL: "https://x.com/Khazix0918",
		Enabled: true, CurrentLevel: "L1", RecipeYAML: socialXRecipe, RecipeVersion: 1}
	if err := store.CreateSource(ctx, src, "initial"); err != nil {
		t.Fatalf("CreateSource: %v", err)
	}
	tweets := []Item{
		{GUID: "https://x.com/Khazix0918/status/1", CanonicalURL: "https://x.com/Khazix0918/status/1", Title: "数字生命卡兹克: post one", PublishedAt: time.Now().Add(-48 * time.Hour)},
		{GUID: "https://x.com/Khazix0918/status/2", CanonicalURL: "https://x.com/Khazix0918/status/2", Title: "数字生命卡兹克: post two", PublishedAt: time.Now().Add(-24 * time.Hour)},
	}
	if _, err := store.UpsertItems(ctx, src.ID, tweets); err != nil {
		t.Fatalf("UpsertItems tweets: %v", err)
	}
	time.Sleep(5 * time.Millisecond)
	if _, err := store.UpdateSourceRecipe(ctx, src.ID, healedFooterRecipe, "L1", "heuristic_heal"); err != nil {
		t.Fatalf("UpdateSourceRecipe heal: %v", err)
	}
	footer := []Item{
		{GUID: "https://x.com/tos", CanonicalURL: "https://x.com/tos", Title: "Terms of Service"},
		{GUID: "https://legal.x.com/imprint.html", CanonicalURL: "https://legal.x.com/imprint.html", Title: "Imprint"},
		{GUID: "https://business.x.com/ads", CanonicalURL: "https://business.x.com/ads", Title: "Ads Info"},
	}
	if _, err := store.UpsertItems(ctx, src.ID, footer); err != nil {
		t.Fatalf("UpsertItems footer: %v", err)
	}
	return src
}

func TestRestoreHealedSocialRecipes(t *testing.T) {
	store, err := Open(":memory:")
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	defer store.Close()
	ctx := context.Background()
	src := newHealedXSource(t, store)
	// A later adaptive relocation of the healed recipe is still part of the automatic chain.
	if _, err := store.UpdateSourceRecipe(ctx, src.ID, healedFooterRecipe+"  fingerprints: {}\n", "", "adaptive_relocate"); err != nil {
		t.Fatalf("UpdateSourceRecipe relocate: %v", err)
	}

	restored, err := store.RestoreHealedSocialRecipes(ctx)
	if err != nil {
		t.Fatalf("RestoreHealedSocialRecipes: %v", err)
	}
	if len(restored) != 1 || restored[0] != src.ID {
		t.Fatalf("expected the healed X source to be restored, got %v", restored)
	}
	got, err := store.GetSource(ctx, src.ID)
	if err != nil {
		t.Fatalf("GetSource: %v", err)
	}
	if !strings.Contains(got.RecipeYAML, "strategy: social_adapter") || got.RecipeVersion != 4 {
		t.Fatalf("social adapter recipe not re-applied as v4: v%d\n%s", got.RecipeVersion, got.RecipeYAML)
	}
	items, err := store.ListItemsBySource(ctx, src.ID, 50)
	if err != nil {
		t.Fatalf("ListItemsBySource: %v", err)
	}
	if len(items) != 2 {
		t.Fatalf("expected only the 2 real posts to remain, got %d", len(items))
	}
	for _, it := range items {
		if !strings.Contains(it.CanonicalURL, "/status/") {
			t.Fatalf("healed footer item survived: %q %s", it.Title, it.CanonicalURL)
		}
	}
	versions, err := store.ListRecipeVersions(ctx, src.ID)
	if err != nil || len(versions) == 0 || versions[0].Reason != RestoreSocialAdapterReason {
		t.Fatalf("restore must be recorded as a recipe version, got %+v (%v)", versions, err)
	}

	again, err := store.RestoreHealedSocialRecipes(ctx)
	if err != nil || len(again) != 0 {
		t.Fatalf("restore must be idempotent, got %v (%v)", again, err)
	}
}

func TestRestoreHealedSocialRecipesRespectsUserEdits(t *testing.T) {
	store, err := Open(":memory:")
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	defer store.Close()
	ctx := context.Background()
	src := newHealedXSource(t, store)
	if _, err := store.UpdateSourceRecipe(ctx, src.ID, healedFooterRecipe, "", "manual_edit"); err != nil {
		t.Fatalf("UpdateSourceRecipe manual: %v", err)
	}

	restored, err := store.RestoreHealedSocialRecipes(ctx)
	if err != nil {
		t.Fatalf("RestoreHealedSocialRecipes: %v", err)
	}
	if len(restored) != 0 {
		t.Fatalf("a recipe the user edited after the heal must be left alone, restored %v", restored)
	}
	items, _ := store.ListItemsBySource(ctx, src.ID, 50)
	if len(items) != 5 {
		t.Fatalf("items must be untouched when nothing is restored, got %d", len(items))
	}
}
