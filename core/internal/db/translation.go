package db

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"html"
	"strings"
	"time"

	"github.com/google/uuid"
)

// CreateOrUpdateTranslator inserts or updates an encrypted translation provider profile.
func (s *Store) CreateOrUpdateTranslator(ctx context.Context, tr *Translator) error {
	now := time.Now().UTC()
	if strings.TrimSpace(tr.ID) == "" {
		tr.ID = uuid.New().String()
	}
	if strings.TrimSpace(tr.DefaultTargetLang) == "" {
		tr.DefaultTargetLang = "zh-CN"
	}
	tr.Provider = strings.ToLower(strings.TrimSpace(tr.Provider))
	tr.Name = strings.TrimSpace(tr.Name)
	tr.BaseURL = strings.TrimSpace(tr.BaseURL)
	tr.Model = strings.TrimSpace(tr.Model)
	tr.UpdatedAt = now

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	// If no translators exist yet, auto-promote the first one to default.
	var total int
	_ = tx.QueryRowContext(ctx, `SELECT COUNT(1) FROM translators`).Scan(&total)
	if total == 0 {
		tr.IsDefault = true
	}

	if tr.IsDefault {
		if _, err := tx.ExecContext(ctx, `UPDATE translators SET is_default = 0 WHERE id != ?`, tr.ID); err != nil {
			return err
		}
	}

	var existingCreated time.Time
	var existingSecret, existingHint string
	err = tx.QueryRowContext(ctx, `SELECT created_at, encrypted_secret, api_key_hint FROM translators WHERE id = ?`, tr.ID).
		Scan(&existingCreated, &existingSecret, &existingHint)

	if errors.Is(err, sql.ErrNoRows) {
		tr.CreatedAt = now
		_, err = tx.ExecContext(ctx, `
			INSERT INTO translators (
				id, name, provider, base_url, model, encrypted_secret, api_key_hint,
				default_target_lang, system_prompt, is_default, created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			tr.ID, tr.Name, tr.Provider, tr.BaseURL, tr.Model, tr.EncryptedSecret, tr.APIKeyHint,
			tr.DefaultTargetLang, tr.SystemPrompt, boolToInt(tr.IsDefault), tr.CreatedAt, tr.UpdatedAt,
		)
	} else if err == nil {
		tr.CreatedAt = existingCreated
		// Preserve existing encrypted API key when user edits name/model/prompt without re-entering the key.
		if tr.EncryptedSecret == "" {
			tr.EncryptedSecret = existingSecret
			tr.APIKeyHint = existingHint
		}
		_, err = tx.ExecContext(ctx, `
			UPDATE translators SET
				name = ?, provider = ?, base_url = ?, model = ?,
				encrypted_secret = ?, api_key_hint = ?, default_target_lang = ?,
				system_prompt = ?, is_default = ?, updated_at = ?
			WHERE id = ?`,
			tr.Name, tr.Provider, tr.BaseURL, tr.Model,
			tr.EncryptedSecret, tr.APIKeyHint, tr.DefaultTargetLang,
			tr.SystemPrompt, boolToInt(tr.IsDefault), tr.UpdatedAt, tr.ID,
		)
	}
	if err != nil {
		return err
	}
	tr.HasAPIKey = tr.EncryptedSecret != "" && tr.APIKeyHint != ""
	return tx.Commit()
}

func scanTranslator(scanner interface{ Scan(...any) error }) (*Translator, error) {
	var t Translator
	var isDef int
	err := scanner.Scan(
		&t.ID, &t.Name, &t.Provider, &t.BaseURL, &t.Model,
		&t.EncryptedSecret, &t.APIKeyHint, &t.DefaultTargetLang,
		&t.SystemPrompt, &isDef, &t.CreatedAt, &t.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	t.IsDefault = isDef == 1
	t.HasAPIKey = t.EncryptedSecret != "" && t.APIKeyHint != ""
	return &t, nil
}

func (s *Store) ListTranslators(ctx context.Context) ([]Translator, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, name, provider, base_url, model, encrypted_secret, api_key_hint,
		       default_target_lang, system_prompt, is_default, created_at, updated_at
		FROM translators
		ORDER BY is_default DESC, created_at ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Translator{}
	for rows.Next() {
		t, err := scanTranslator(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *t)
	}
	return out, rows.Err()
}

func (s *Store) GetTranslator(ctx context.Context, id string) (*Translator, error) {
	row := s.db.QueryRowContext(ctx, `
		SELECT id, name, provider, base_url, model, encrypted_secret, api_key_hint,
		       default_target_lang, system_prompt, is_default, created_at, updated_at
		FROM translators WHERE id = ? LIMIT 1`, id)
	t, err := scanTranslator(row)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return t, err
}

func (s *Store) GetDefaultTranslator(ctx context.Context) (*Translator, error) {
	row := s.db.QueryRowContext(ctx, `
		SELECT id, name, provider, base_url, model, encrypted_secret, api_key_hint,
		       default_target_lang, system_prompt, is_default, created_at, updated_at
		FROM translators ORDER BY is_default DESC, created_at ASC LIMIT 1`)
	t, err := scanTranslator(row)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return t, err
}

func (s *Store) SetDefaultTranslator(ctx context.Context, id string) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	var exists int
	if err := tx.QueryRowContext(ctx, `SELECT COUNT(1) FROM translators WHERE id = ?`, id).Scan(&exists); err != nil {
		return err
	}
	if exists == 0 {
		return fmt.Errorf("translator not found")
	}
	if _, err := tx.ExecContext(ctx, `UPDATE translators SET is_default = 0`); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE translators SET is_default = 1, updated_at = ? WHERE id = ?`, time.Now().UTC(), id); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *Store) DeleteTranslator(ctx context.Context, id string) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	if _, err := tx.ExecContext(ctx, `UPDATE source_translations SET translator_id = '' WHERE translator_id = ?`, id); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM translators WHERE id = ?`, id); err != nil {
		return err
	}
	// Ensure one default remains if any translator still exists.
	var hasDef int
	_ = tx.QueryRowContext(ctx, `SELECT COUNT(1) FROM translators WHERE is_default = 1`).Scan(&hasDef)
	if hasDef == 0 {
		_, _ = tx.ExecContext(ctx, `UPDATE translators SET is_default = 1 WHERE id = (SELECT id FROM translators ORDER BY created_at ASC LIMIT 1)`)
	}
	return tx.Commit()
}

// UpsertSourceTranslation saves per-source RSS translation settings.
func (s *Store) UpsertSourceTranslation(ctx context.Context, st *SourceTranslation) error {
	st.Mode = NormalizeTranslationMode(st.Mode)
	if strings.TrimSpace(st.TargetLang) == "" {
		st.TargetLang = "zh-CN"
	}
	st.UpdatedAt = time.Now().UTC()
	_, err := s.db.ExecContext(ctx, `
		INSERT INTO source_translations (source_id, enabled, translator_id, target_lang, mode, translate_body, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(source_id) DO UPDATE SET
			enabled = excluded.enabled,
			translator_id = excluded.translator_id,
			target_lang = excluded.target_lang,
			mode = excluded.mode,
			translate_body = excluded.translate_body,
			updated_at = excluded.updated_at`,
		st.SourceID, boolToInt(st.Enabled), strings.TrimSpace(st.TranslatorID),
		strings.TrimSpace(st.TargetLang), st.Mode, boolToInt(st.TranslateBody), st.UpdatedAt,
	)
	return err
}

func NormalizeTranslationMode(mode string) string {
	switch strings.ToLower(strings.TrimSpace(mode)) {
	case TranslationModeTranslatedOnly, "only", "translated":
		return TranslationModeTranslatedOnly
	default:
		return TranslationModeBilingual
	}
}

func (s *Store) GetSourceTranslation(ctx context.Context, sourceID string) (*SourceTranslation, error) {
	var st SourceTranslation
	var enabled, trBody int
	err := s.db.QueryRowContext(ctx, `
		SELECT source_id, enabled, translator_id, target_lang, mode, translate_body, updated_at
		FROM source_translations WHERE source_id = ?`, sourceID).
		Scan(&st.SourceID, &enabled, &st.TranslatorID, &st.TargetLang, &st.Mode, &trBody, &st.UpdatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	st.Enabled = enabled == 1
	st.TranslateBody = trBody == 1
	st.Mode = NormalizeTranslationMode(st.Mode)
	return &st, nil
}

func (s *Store) ListSourceTranslationsMap(ctx context.Context) (map[string]*SourceTranslation, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT source_id, enabled, translator_id, target_lang, mode, translate_body, updated_at
		FROM source_translations`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make(map[string]*SourceTranslation)
	for rows.Next() {
		var st SourceTranslation
		var enabled, trBody int
		if err := rows.Scan(&st.SourceID, &enabled, &st.TranslatorID, &st.TargetLang, &st.Mode, &trBody, &st.UpdatedAt); err != nil {
			return nil, err
		}
		st.Enabled = enabled == 1
		st.TranslateBody = trBody == 1
		st.Mode = NormalizeTranslationMode(st.Mode)
		cp := st
		out[st.SourceID] = &cp
	}
	return out, rows.Err()
}

// UpsertItemTranslation caches translated title/summary/body for an item & target language.
func (s *Store) UpsertItemTranslation(ctx context.Context, it *ItemTranslation) error {
	it.UpdatedAt = time.Now().UTC()
	_, err := s.db.ExecContext(ctx, `
		INSERT INTO item_translations (
			item_id, target_lang, translated_title, translated_summary,
			translated_html, bilingual_html, translated_text, provider_name, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(item_id, target_lang) DO UPDATE SET
			translated_title = excluded.translated_title,
			translated_summary = excluded.translated_summary,
			translated_html = excluded.translated_html,
			bilingual_html = excluded.bilingual_html,
			translated_text = excluded.translated_text,
			provider_name = excluded.provider_name,
			updated_at = excluded.updated_at`,
		it.ItemID, it.TargetLang, it.TranslatedTitle, it.TranslatedSummary,
		it.TranslatedHTML, it.BilingualHTML, it.TranslatedText, it.ProviderName, it.UpdatedAt,
	)
	return err
}

func (s *Store) GetItemTranslationsMap(ctx context.Context, itemIDs []string, targetLang string) (map[string]*ItemTranslation, error) {
	out := make(map[string]*ItemTranslation)
	if len(itemIDs) == 0 || strings.TrimSpace(targetLang) == "" {
		return out, nil
	}
	placeholders := make([]string, len(itemIDs))
	args := make([]any, 0, len(itemIDs)+1)
	args = append(args, targetLang)
	for i, id := range itemIDs {
		placeholders[i] = "?"
		args = append(args, id)
	}
	query := fmt.Sprintf(`
		SELECT item_id, target_lang, translated_title, translated_summary,
		       translated_html, bilingual_html, translated_text, provider_name, updated_at
		FROM item_translations
		WHERE target_lang = ? AND item_id IN (%s)`, strings.Join(placeholders, ","))
	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return out, err
	}
	defer rows.Close()
	for rows.Next() {
		var t ItemTranslation
		if err := rows.Scan(
			&t.ItemID, &t.TargetLang, &t.TranslatedTitle, &t.TranslatedSummary,
			&t.TranslatedHTML, &t.BilingualHTML, &t.TranslatedText, &t.ProviderName, &t.UpdatedAt,
		); err != nil {
			return out, err
		}
		cp := t
		out[t.ItemID] = &cp
	}
	return out, rows.Err()
}

// ListUntranslatedItems returns recent items for a source that do not yet have a cached translation for targetLang.
func (s *Store) ListUntranslatedItems(ctx context.Context, sourceID, targetLang string, limit int) ([]Item, error) {
	return s.ListUntranslatedItemsForBody(ctx, sourceID, targetLang, false, limit)
}

// ListUntranslatedItemsForBody returns recent items missing translations, and when needBody is true
// also includes items that were previously translated in title-only mode (empty translated_html) despite having body/summary text.
func (s *Store) ListUntranslatedItemsForBody(ctx context.Context, sourceID, targetLang string, needBody bool, limit int) ([]Item, error) {
	if limit <= 0 || limit > 50 {
		limit = 15
	}
	var query string
	if needBody {
		query = `
		SELECT i.id, i.source_id, i.guid, i.canonical_url, i.title, i.author, i.summary,
		       i.content_html, i.content_text, i.image_url, i.enclosure_url, i.enclosure_type,
		       i.categories_json, i.content_hash, i.published_at, i.fetched_at
		FROM items i
		LEFT JOIN item_translations t ON t.item_id = i.id AND t.target_lang = ?
		WHERE i.source_id = ? AND (
			t.item_id IS NULL
			OR (
				TRIM(COALESCE(t.translated_html, '')) = ''
				AND TRIM(COALESCE(t.translated_summary, '')) = ''
				AND (TRIM(i.content_html) != '' OR TRIM(i.summary) != '')
			)
		)
		ORDER BY i.published_at DESC, i.fetched_at DESC
		LIMIT ?`
	} else {
		query = `
		SELECT i.id, i.source_id, i.guid, i.canonical_url, i.title, i.author, i.summary,
		       i.content_html, i.content_text, i.image_url, i.enclosure_url, i.enclosure_type,
		       i.categories_json, i.content_hash, i.published_at, i.fetched_at
		FROM items i
		LEFT JOIN item_translations t ON t.item_id = i.id AND t.target_lang = ?
		WHERE i.source_id = ? AND t.item_id IS NULL
		ORDER BY i.published_at DESC, i.fetched_at DESC
		LIMIT ?`
	}
	rows, err := s.rdb.QueryContext(ctx, query, targetLang, sourceID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanItems(rows)
}

// ApplyTranslations renders a non-destructive bilingual or translated-only view of items
// based on each item's source translation config, returning the transformed items plus an ETag signature suffix.
func (s *Store) ApplyTranslations(ctx context.Context, items []Item, cfgBySource map[string]*SourceTranslation) ([]Item, string) {
	if len(items) == 0 || len(cfgBySource) == 0 {
		return items, ""
	}

	// Group item IDs by target language for enabled sources.
	idsByLang := make(map[string][]string)
	for _, it := range items {
		cfg := cfgBySource[it.SourceID]
		if cfg == nil || !cfg.Enabled {
			continue
		}
		lang := strings.TrimSpace(cfg.TargetLang)
		if lang == "" {
			lang = "zh-CN"
		}
		idsByLang[lang] = append(idsByLang[lang], it.ID)
	}
	if len(idsByLang) == 0 {
		return items, ""
	}

	cache := make(map[string]*ItemTranslation)
	for lang, ids := range idsByLang {
		m, err := s.GetItemTranslationsMap(ctx, ids, lang)
		if err != nil {
			continue
		}
		for k, v := range m {
			cache[k+"|"+lang] = v
		}
	}

	out := make([]Item, len(items))
	var sigBuilder strings.Builder
	for i, it := range items {
		out[i] = it
		cfg := cfgBySource[it.SourceID]
		if cfg == nil || !cfg.Enabled {
			continue
		}
		lang := strings.TrimSpace(cfg.TargetLang)
		if lang == "" {
			lang = "zh-CN"
		}
		mode := NormalizeTranslationMode(cfg.Mode)
		tr := cache[it.ID+"|"+lang]
		if tr == nil {
			continue
		}
		sigBuilder.WriteString("|")
		sigBuilder.WriteString(mode)
		sigBuilder.WriteString(":")
		sigBuilder.WriteString(lang)
		sigBuilder.WriteString(":")
		if cfg.TranslateBody {
			sigBuilder.WriteString("1:")
		} else {
			sigBuilder.WriteString("0:")
		}
		sigBuilder.WriteString(fmt.Sprintf("%d", tr.UpdatedAt.Unix()))

		// Apply title according to mode
		trTitle := strings.TrimSpace(tr.TranslatedTitle)
		if trTitle != "" {
			if mode == TranslationModeTranslatedOnly || strings.EqualFold(trTitle, strings.TrimSpace(it.Title)) {
				out[i].Title = trTitle
			} else {
				out[i].Title = trTitle + " | " + it.Title
			}
		}

		// Apply summary & body HTML when translate_body is enabled
		if cfg.TranslateBody {
			trSum := strings.TrimSpace(tr.TranslatedSummary)
			if mode == TranslationModeTranslatedOnly {
				if trSum != "" {
					out[i].Summary = trSum
				}
				if strings.TrimSpace(tr.TranslatedHTML) != "" {
					out[i].ContentHTML = tr.TranslatedHTML
				} else if trSum != "" {
					out[i].ContentHTML = "<p>" + html.EscapeString(trSum) + "</p>"
				}
				if strings.TrimSpace(tr.TranslatedText) != "" {
					out[i].ContentText = tr.TranslatedText
				} else if trSum != "" {
					out[i].ContentText = trSum
				}
			} else {
				// Bilingual mode: original + translated cleanly paired
				if trSum != "" && !strings.EqualFold(trSum, strings.TrimSpace(it.Summary)) {
					if strings.TrimSpace(it.Summary) != "" {
						out[i].Summary = trSum + "\n" + it.Summary
					} else {
						out[i].Summary = trSum
					}
				}
				if strings.TrimSpace(tr.BilingualHTML) != "" {
					out[i].ContentHTML = tr.BilingualHTML
				} else if trSum != "" {
					origBody := it.ContentHTML
					if origBody == "" && it.Summary != "" {
						origBody = "<p>" + html.EscapeString(it.Summary) + "</p>"
					}
					if origBody != "" {
						out[i].ContentHTML = origBody + `<p class="rssbar-tr-bi" style="margin-top:6px;padding-left:10px;border-left:2.5px solid #006fff;color:#475569;">` + html.EscapeString(trSum) + `</p>`
					} else {
						out[i].ContentHTML = "<p>" + html.EscapeString(trSum) + "</p>"
					}
				}
				if strings.TrimSpace(tr.TranslatedText) != "" && strings.TrimSpace(it.ContentText) != "" {
					out[i].ContentText = tr.TranslatedText + "\n\n" + it.ContentText
				}
			}
		}
	}
	return out, sigBuilder.String()
}
