package db

import (
	"context"
	"testing"
	"time"
)

func TestUpsertItemsClampsFuturePublishedAt(t *testing.T) {
	store, err := Open(":memory:")
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	defer store.Close()

	ctx := context.Background()
	src := &Source{Name: "tz", Type: SourceTypeWeb, URL: "https://example.com/news", Enabled: true, CurrentLevel: "L1",
		RecipeYAML: "id: tz\nversion: 1\nmatch:\n  url: https://example.com/news\nfetch:\n  min_level: L1\nextract:\n  strategy: native_feed\n"}
	if err := store.CreateSource(ctx, src, "initial"); err != nil {
		t.Fatalf("CreateSource: %v", err)
	}

	now := time.Now().UTC()
	items := []Item{
		{GUID: "future", CanonicalURL: "https://example.com/a", Title: "Misread time zone", PublishedAt: now.Add(8 * time.Hour)},
		{GUID: "skew", CanonicalURL: "https://example.com/b", Title: "Small clock skew", PublishedAt: now.Add(5 * time.Minute)},
		{GUID: "past", CanonicalURL: "https://example.com/c", Title: "Normal", PublishedAt: now.Add(-time.Hour)},
	}
	if _, err := store.UpsertItems(ctx, src.ID, items); err != nil {
		t.Fatalf("UpsertItems: %v", err)
	}
	got, err := store.ListItemsBySource(ctx, src.ID, 10)
	if err != nil {
		t.Fatalf("ListItemsBySource: %v", err)
	}
	byGUID := map[string]time.Time{}
	for _, it := range got {
		byGUID[it.GUID] = it.PublishedAt.UTC()
	}
	if p := byGUID["future"]; p.After(now.Add(time.Minute)) {
		t.Fatalf("future published_at should be clamped to ingest time, got %v (now %v)", p, now)
	}
	if p := byGUID["skew"]; !p.After(now) {
		t.Fatalf("small skew within tolerance should be kept, got %v", p)
	}
	if p := byGUID["past"]; !p.Before(now) {
		t.Fatalf("past published_at must be unchanged, got %v", p)
	}
}
