package db

import (
	"context"
	"database/sql"
	"fmt"
	"strings"
	"time"

	"gopkg.in/yaml.v3"
)

// healRecipeReasons are the recipe_versions reasons written when generic DOM self-heal replaces a recipe.
var healRecipeReasons = map[string]bool{
	"ai_heal":               true,
	"heuristic_heal":        true,
	"ai_heal_manual":        true,
	"heuristic_heal_manual": true,
}

// RestoreSocialAdapterReason marks the recipe version written by RestoreHealedSocialRecipes.
const RestoreSocialAdapterReason = "restore_social_adapter"

func recipeExtractStrategy(recipeYAML string) string {
	var r struct {
		Extract struct {
			Strategy string `yaml:"strategy"`
		} `yaml:"extract"`
	}
	if err := yaml.Unmarshal([]byte(recipeYAML), &r); err != nil {
		return ""
	}
	return strings.TrimSpace(r.Extract.Strategy)
}

// RestoreHealedSocialRecipes undoes generic DOM self-heals that replaced a dedicated social_adapter recipe.
//
// Builds before the social-adapter heal guard also healed social sources: on X the logged-out profile page
// only carries its footer (Terms of Service, Privacy Policy, Cookie Policy, Imprint, Ads info), so those links
// became the source's "items" and the platform adapter was never called again. For every source whose live
// recipe descends from a social_adapter version only through heal / adaptive_relocate versions, this re-applies
// that social_adapter recipe as a new version and deletes the items stored while the healed recipe was live.
// Manual edits, URL changes and rollbacks after the heal are respected (left untouched). Idempotent.
func (s *Store) RestoreHealedSocialRecipes(ctx context.Context) ([]string, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT s.id, s.recipe_yaml, s.recipe_version FROM sources s
		WHERE EXISTS (
			SELECT 1 FROM recipe_versions v
			WHERE v.source_id = s.id AND v.reason IN ('ai_heal', 'heuristic_heal', 'ai_heal_manual', 'heuristic_heal_manual')
		)`)
	if err != nil {
		return nil, err
	}
	type candidate struct {
		id      string
		version int
	}
	var cands []candidate
	for rows.Next() {
		var id, recipeYAML string
		var version int
		if err := rows.Scan(&id, &recipeYAML, &version); err != nil {
			rows.Close()
			return nil, err
		}
		if recipeExtractStrategy(recipeYAML) != "social_adapter" {
			cands = append(cands, candidate{id: id, version: version})
		}
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}

	var restored []string
	for _, c := range cands {
		ok, err := s.restoreHealedSocialRecipe(ctx, c.id, c.version)
		if err != nil {
			return restored, fmt.Errorf("restore source %s: %w", c.id, err)
		}
		if ok {
			restored = append(restored, c.id)
		}
	}
	return restored, nil
}

type recipeVersionRow struct {
	version   int
	yaml      string
	reason    string
	createdAt time.Time
}

func (s *Store) restoreHealedSocialRecipe(ctx context.Context, sourceID string, liveVersion int) (bool, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT version, recipe_yaml, reason, created_at FROM recipe_versions
		WHERE source_id = ? AND version <= ? ORDER BY version DESC`, sourceID, liveVersion)
	if err != nil {
		return false, err
	}
	var vers []recipeVersionRow
	for rows.Next() {
		var v recipeVersionRow
		if err := rows.Scan(&v.version, &v.yaml, &v.reason, &v.createdAt); err != nil {
			rows.Close()
			return false, err
		}
		vers = append(vers, v)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return false, err
	}
	if len(vers) == 0 || vers[0].version != liveVersion {
		return false, nil
	}

	// Walk back from the live recipe through automatic versions only, down to the recipe they replaced.
	healed := false
	var cutoff time.Time
	var restore *recipeVersionRow
walk:
	for i := range vers {
		v := &vers[i]
		switch {
		case healRecipeReasons[v.reason]:
			healed = true
			cutoff = v.createdAt
		case v.reason == "adaptive_relocate":
			cutoff = v.createdAt
		default:
			if healed && recipeExtractStrategy(v.yaml) == "social_adapter" {
				restore = v
			}
			break walk
		}
	}
	if restore == nil {
		return false, nil
	}

	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return false, err
	}
	defer tx.Rollback()

	res, err := tx.ExecContext(ctx, `
		UPDATE sources SET recipe_yaml = ?, recipe_version = ?, current_level = 'L1', consecutive_errors = 0,
			last_error = '', etag = '', last_modified = '', next_fetch_at = ?, updated_at = ?
		WHERE id = ? AND recipe_version = ?`,
		restore.yaml, liveVersion+1, now, now, sourceID, liveVersion)
	if err != nil {
		return false, err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return false, nil
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO recipe_versions (source_id, version, recipe_yaml, reason, created_at)
		VALUES (?, ?, ?, ?, ?)`, sourceID, liveVersion+1, restore.yaml, RestoreSocialAdapterReason, now); err != nil {
		return false, err
	}
	_, _ = tx.ExecContext(ctx, `
		DELETE FROM recipe_versions WHERE id IN (
			SELECT id FROM recipe_versions WHERE source_id = ? ORDER BY version DESC LIMIT -1 OFFSET 20
		)`, sourceID)

	// Everything stored while the healed recipe was live came from the generic page, not from the platform.
	itemRows, err := tx.QueryContext(ctx, `SELECT id, fetched_at FROM items WHERE source_id = ?`, sourceID)
	if err != nil {
		return false, err
	}
	var junk []any
	for itemRows.Next() {
		var id string
		var fetchedAt sql.NullTime
		if err := itemRows.Scan(&id, &fetchedAt); err != nil {
			itemRows.Close()
			return false, err
		}
		if fetchedAt.Valid && !fetchedAt.Time.Before(cutoff) {
			junk = append(junk, id)
		}
	}
	itemRows.Close()
	if err := itemRows.Err(); err != nil {
		return false, err
	}
	for start := 0; start < len(junk); start += 200 {
		end := min(start+200, len(junk))
		if _, err := tx.ExecContext(ctx,
			fmt.Sprintf(`DELETE FROM items WHERE id IN (%s)`, sqlPlaceholders(end-start)), junk[start:end]...); err != nil {
			return false, err
		}
	}
	if err := tx.Commit(); err != nil {
		return false, err
	}
	return true, nil
}
