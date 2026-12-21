package db

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync/atomic"
	"time"

	"github.com/google/uuid"
	_ "modernc.org/sqlite"
)

var slugCleanRe = regexp.MustCompile(`[^a-z0-9-]+`)

// Store manages persistent SQLite WAL storage for RSSBar with split write/read pools.
type Store struct {
	db         *sql.DB
	rdb        *sql.DB
	logWriteCt atomic.Uint64
}

// Open initializes a SQLite database with WAL mode, foreign keys, tuned low-RAM VPS pragmas, and schema migrations.
func Open(dbPath string) (*Store, error) {
	if dbPath != ":memory:" && !strings.HasPrefix(dbPath, "file:") {
		if err := os.MkdirAll(filepath.Dir(dbPath), 0o755); err != nil {
			return nil, fmt.Errorf("create db dir: %w", err)
		}
	}
	dsn := dbPath
	if dbPath != ":memory:" {
		dsn = fmt.Sprintf("%s?_pragma=journal_mode(WAL)&_pragma=busy_timeout(5000)&_pragma=synchronous(NORMAL)&_pragma=foreign_keys(ON)&_pragma=temp_store(MEMORY)&_pragma=cache_size(-8000)&_pragma=mmap_size(33554432)", dbPath)
	}
	conn, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}
	// SQLite WAL works best with a single writer connection pool on low-RAM VPS.
	conn.SetMaxOpenConns(1)
	conn.SetMaxIdleConns(1)

	if err := migrate(conn); err != nil {
		_ = conn.Close()
		return nil, fmt.Errorf("migrate sqlite: %w", err)
	}

	// Open a small concurrent read-only pool for WAL reads when backed by a real file.
	rdb := conn
	if dbPath != ":memory:" && !strings.HasPrefix(dbPath, "file:") {
		roDSN := fmt.Sprintf("%s?_pragma=busy_timeout(5000)&_pragma=query_only(ON)&_pragma=temp_store(MEMORY)&_pragma=cache_size(-4000)&_pragma=mmap_size(33554432)", dbPath)
		if roConn, roErr := sql.Open("sqlite", roDSN); roErr == nil {
			roConn.SetMaxOpenConns(4)
			roConn.SetMaxIdleConns(2)
			rdb = roConn
		}
	}
	return &Store{db: conn, rdb: rdb}, nil
}

func (s *Store) Close() error {
	var err error
	if s.rdb != nil && s.rdb != s.db {
		err = s.rdb.Close()
	}
	if err2 := s.db.Close(); err2 != nil && err == nil {
		err = err2
	}
	return err
}

func migrate(conn *sql.DB) error {
	_, _ = conn.Exec(`PRAGMA auto_vacuum = INCREMENTAL;`)
	schema := `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sources (
	id TEXT PRIMARY KEY,
	slug TEXT NOT NULL UNIQUE,
	name TEXT NOT NULL,
	description TEXT NOT NULL DEFAULT '',
	type TEXT NOT NULL DEFAULT 'web',
	url TEXT NOT NULL DEFAULT '',
	site_url TEXT NOT NULL DEFAULT '',
	icon_url TEXT NOT NULL DEFAULT '',
	tags_json TEXT NOT NULL DEFAULT '[]',
	enabled INTEGER NOT NULL DEFAULT 1,
	current_level TEXT NOT NULL DEFAULT 'L0',
	recipe_yaml TEXT NOT NULL DEFAULT '',
	recipe_version INTEGER NOT NULL DEFAULT 1,
	auto_heal INTEGER NOT NULL DEFAULT 1,
	full_text INTEGER NOT NULL DEFAULT 0,
	proxy_media INTEGER NOT NULL DEFAULT 1,
	egress_profile TEXT NOT NULL DEFAULT 'direct',
	inbound_address TEXT NOT NULL DEFAULT '',
	push_token TEXT NOT NULL DEFAULT '',
	etag TEXT NOT NULL DEFAULT '',
	last_modified TEXT NOT NULL DEFAULT '',
	poll_interval_sec INTEGER NOT NULL DEFAULT 1800,
	next_fetch_at DATETIME NOT NULL,
	last_fetch_at DATETIME,
	last_success_at DATETIME,
	last_status TEXT NOT NULL DEFAULT 'pending',
	last_error TEXT NOT NULL DEFAULT '',
	last_latency_ms INTEGER NOT NULL DEFAULT 0,
	consecutive_errors INTEGER NOT NULL DEFAULT 0,
	created_at DATETIME NOT NULL,
	updated_at DATETIME NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sources_next_fetch ON sources(enabled, type, next_fetch_at);
CREATE INDEX IF NOT EXISTS idx_sources_inbound ON sources(inbound_address);

CREATE TABLE IF NOT EXISTS items (
	id TEXT PRIMARY KEY,
	source_id TEXT NOT NULL,
	guid TEXT NOT NULL,
	canonical_url TEXT NOT NULL DEFAULT '',
	title TEXT NOT NULL,
	author TEXT NOT NULL DEFAULT '',
	summary TEXT NOT NULL DEFAULT '',
	content_html TEXT NOT NULL DEFAULT '',
	content_text TEXT NOT NULL DEFAULT '',
	image_url TEXT NOT NULL DEFAULT '',
	enclosure_url TEXT NOT NULL DEFAULT '',
	enclosure_type TEXT NOT NULL DEFAULT '',
	categories_json TEXT NOT NULL DEFAULT '[]',
	content_hash TEXT NOT NULL,
	published_at DATETIME NOT NULL,
	fetched_at DATETIME NOT NULL,
	FOREIGN KEY(source_id) REFERENCES sources(id) ON DELETE CASCADE,
	UNIQUE(source_id, guid)
);

CREATE INDEX IF NOT EXISTS idx_items_source_pub ON items(source_id, published_at DESC, fetched_at DESC);
CREATE INDEX IF NOT EXISTS idx_items_pub_fetched ON items(published_at DESC, fetched_at DESC);
CREATE INDEX IF NOT EXISTS idx_items_hash ON items(content_hash);
CREATE INDEX IF NOT EXISTS idx_items_source_hash ON items(source_id, content_hash);

CREATE TABLE IF NOT EXISTS recipe_versions (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	source_id TEXT NOT NULL,
	version INTEGER NOT NULL,
	recipe_yaml TEXT NOT NULL,
	reason TEXT NOT NULL DEFAULT 'manual',
	created_at DATETIME NOT NULL,
	FOREIGN KEY(source_id) REFERENCES sources(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_recipe_versions_source ON recipe_versions(source_id, version DESC);

CREATE TABLE IF NOT EXISTS credentials (
	id TEXT PRIMARY KEY,
	domain TEXT NOT NULL UNIQUE,
	label TEXT NOT NULL DEFAULT '',
	encrypted_blob TEXT NOT NULL,
	created_at DATETIME NOT NULL,
	updated_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS fetch_logs (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	source_id TEXT NOT NULL,
	level TEXT NOT NULL DEFAULT 'L0',
	status TEXT NOT NULL,
	items_found INTEGER NOT NULL DEFAULT 0,
	items_new INTEGER NOT NULL DEFAULT 0,
	latency_ms INTEGER NOT NULL DEFAULT 0,
	error_msg TEXT NOT NULL DEFAULT '',
	created_at DATETIME NOT NULL,
	FOREIGN KEY(source_id) REFERENCES sources(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_fetch_logs_source ON fetch_logs(source_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fetch_logs_created ON fetch_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS virtual_feeds (
	id TEXT PRIMARY KEY,
	slug TEXT NOT NULL UNIQUE,
	name TEXT NOT NULL,
	description TEXT NOT NULL DEFAULT '',
	source_ids_json TEXT NOT NULL DEFAULT '[]',
	include_keywords_json TEXT NOT NULL DEFAULT '[]',
	exclude_keywords_json TEXT NOT NULL DEFAULT '[]',
	deduplicate INTEGER NOT NULL DEFAULT 1,
	max_items INTEGER NOT NULL DEFAULT 50,
	created_at DATETIME NOT NULL,
	updated_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS translators (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	provider TEXT NOT NULL,
	base_url TEXT NOT NULL DEFAULT '',
	model TEXT NOT NULL DEFAULT '',
	encrypted_secret TEXT NOT NULL DEFAULT '',
	api_key_hint TEXT NOT NULL DEFAULT '',
	default_target_lang TEXT NOT NULL DEFAULT 'zh-CN',
	system_prompt TEXT NOT NULL DEFAULT '',
	is_default INTEGER NOT NULL DEFAULT 0,
	created_at DATETIME NOT NULL,
	updated_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS source_translations (
	source_id TEXT PRIMARY KEY,
	enabled INTEGER NOT NULL DEFAULT 0,
	translator_id TEXT NOT NULL DEFAULT '',
	target_lang TEXT NOT NULL DEFAULT 'zh-CN',
	mode TEXT NOT NULL DEFAULT 'bilingual',
	translate_body INTEGER NOT NULL DEFAULT 1,
	updated_at DATETIME NOT NULL,
	FOREIGN KEY(source_id) REFERENCES sources(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS item_translations (
	item_id TEXT NOT NULL,
	target_lang TEXT NOT NULL,
	translated_title TEXT NOT NULL DEFAULT '',
	translated_summary TEXT NOT NULL DEFAULT '',
	translated_html TEXT NOT NULL DEFAULT '',
	bilingual_html TEXT NOT NULL DEFAULT '',
	translated_text TEXT NOT NULL DEFAULT '',
	provider_name TEXT NOT NULL DEFAULT '',
	updated_at DATETIME NOT NULL,
	PRIMARY KEY (item_id, target_lang),
	FOREIGN KEY(item_id) REFERENCES items(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_item_translations_item ON item_translations(item_id);
`
	if _, err := conn.Exec(schema); err != nil {
		return err
	}
	return migrateFTSExternalContent(conn)
}

// migrateFTSExternalContent upgrades items_fts to an external-content FTS5 table backed by items.rowid
// with automatic AFTER INSERT/DELETE/UPDATE triggers (O(log N) maintenance, zero orphan entries).
func migrateFTSExternalContent(conn *sql.DB) error {
	var ftsSQL string
	_ = conn.QueryRow(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'items_fts'`).Scan(&ftsSQL)
	needsRebuild := !strings.Contains(strings.ToLower(ftsSQL), "content='items'")
	if needsRebuild {
		if _, err := conn.Exec(`DROP TABLE IF EXISTS items_fts;`); err != nil {
			return err
		}
		if _, err := conn.Exec(`
			CREATE VIRTUAL TABLE items_fts USING fts5(
				title,
				summary,
				content_text,
				content='items',
				content_rowid='rowid',
				tokenize = 'unicode61'
			);
		`); err != nil {
			return err
		}
	}
	triggers := `
CREATE TRIGGER IF NOT EXISTS items_fts_ai AFTER INSERT ON items BEGIN
	INSERT INTO items_fts(rowid, title, summary, content_text)
	VALUES (new.rowid, new.title, new.summary, new.content_text);
END;
CREATE TRIGGER IF NOT EXISTS items_fts_ad AFTER DELETE ON items BEGIN
	INSERT INTO items_fts(items_fts, rowid, title, summary, content_text)
	VALUES ('delete', old.rowid, old.title, old.summary, old.content_text);
END;
CREATE TRIGGER IF NOT EXISTS items_fts_au AFTER UPDATE OF title, summary, content_text ON items BEGIN
	INSERT INTO items_fts(items_fts, rowid, title, summary, content_text)
	VALUES ('delete', old.rowid, old.title, old.summary, old.content_text);
	INSERT INTO items_fts(rowid, title, summary, content_text)
	VALUES (new.rowid, new.title, new.summary, new.content_text);
END;
`
	if _, err := conn.Exec(triggers); err != nil {
		return err
	}
	if needsRebuild {
		if _, err := conn.Exec(`INSERT INTO items_fts(items_fts) VALUES('rebuild');`); err != nil {
			return err
		}
	}
	return nil
}

// MakeSlug turns a human title into a clean URL slug.
func MakeSlug(input string) string {
	s := strings.ToLower(strings.TrimSpace(input))
	s = strings.ReplaceAll(s, " ", "-")
	s = strings.ReplaceAll(s, "_", "-")
	s = slugCleanRe.ReplaceAllString(s, "")
	s = strings.Trim(s, "-")
	if len(s) > 48 {
		s = strings.Trim(s[:48], "-")
	}
	if s == "" {
		s = "feed-" + uuid.New().String()[:8]
	}
	return s
}

// CanonicalizeURL normalizes tracking params so duplicate articles share a URL key.
func CanonicalizeURL(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return ""
	}
	u, err := url.Parse(raw)
	if err != nil {
		return raw
	}
	u.Fragment = ""
	u.Host = strings.ToLower(u.Host)
	q := u.Query()
	for key := range q {
		lk := strings.ToLower(key)
		if strings.HasPrefix(lk, "utm_") || lk == "spm" || lk == "ref" || lk == "fbclid" || lk == "gclid" || lk == "source" {
			q.Del(key)
		}
	}
	u.RawQuery = q.Encode()
	return u.String()
}

// ComputeItemHash builds a stable deduplication hash from title and URL/content.
func ComputeItemHash(title, canonicalURL, content string) string {
	normTitle := strings.ToLower(strings.TrimSpace(title))
	h := sha256.New()
	h.Write([]byte(normTitle))
	h.Write([]byte("|"))
	if canonicalURL != "" {
		h.Write([]byte(canonicalURL))
	} else {
		if len(content) > 512 {
			content = content[:512]
		}
		h.Write([]byte(content))
	}
	return hex.EncodeToString(h.Sum(nil))[:24]
}

// CreateSource inserts a new source and records its initial Recipe version if present.
func (s *Store) CreateSource(ctx context.Context, src *Source, versionReason string) error {
	now := time.Now().UTC()
	if src.ID == "" {
		src.ID = uuid.New().String()
	}
	if src.Slug == "" {
		src.Slug = MakeSlug(src.Name)
	}
	if src.Type == "" {
		src.Type = SourceTypeWeb
	}
	if src.CurrentLevel == "" {
		switch src.Type {
		case SourceTypeNewsletter:
			src.CurrentLevel = "SMTP"
		case SourceTypePush:
			src.CurrentLevel = "PUSH"
		default:
			src.CurrentLevel = "L0"
		}
	}
	if src.RecipeVersion <= 0 {
		src.RecipeVersion = 1
	}
	if src.PollIntervalSec <= 0 {
		src.PollIntervalSec = 1800
	}
	if src.NextFetchAt.IsZero() {
		src.NextFetchAt = now
	} else {
		src.NextFetchAt = src.NextFetchAt.UTC()
	}
	if src.LastStatus == "" {
		src.LastStatus = "pending"
	}
	if src.EgressProfile == "" {
		src.EgressProfile = "direct"
	}
	src.CreatedAt = now
	src.UpdatedAt = now

	tagsJSON, _ := json.Marshal(src.Tags)

	// Ensure unique slug on collision.
	var exists int
	_ = s.db.QueryRowContext(ctx, `SELECT COUNT(1) FROM sources WHERE slug = ?`, src.Slug).Scan(&exists)
	if exists > 0 {
		src.Slug = fmt.Sprintf("%s-%s", src.Slug, uuid.New().String()[:6])
	}

	_, err := s.db.ExecContext(ctx, `
		INSERT INTO sources (
			id, slug, name, description, type, url, site_url, icon_url, tags_json,
			enabled, current_level, recipe_yaml, recipe_version, auto_heal, full_text,
			proxy_media, egress_profile, inbound_address, push_token, etag, last_modified,
			poll_interval_sec, next_fetch_at, last_status, last_error, last_latency_ms,
			consecutive_errors, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		src.ID, src.Slug, src.Name, src.Description, string(src.Type), src.URL, src.SiteURL, src.IconURL, string(tagsJSON),
		boolToInt(src.Enabled), src.CurrentLevel, src.RecipeYAML, src.RecipeVersion, boolToInt(src.AutoHeal), boolToInt(src.FullText),
		boolToInt(src.ProxyMedia), src.EgressProfile, strings.ToLower(src.InboundAddress), src.PushToken, src.ETag, src.LastModified,
		src.PollIntervalSec, src.NextFetchAt, src.LastStatus, src.LastError, src.LastLatencyMs,
		src.ConsecutiveErrors, src.CreatedAt, src.UpdatedAt,
	)
	if err != nil {
		return err
	}
	if strings.TrimSpace(src.RecipeYAML) != "" {
		if versionReason == "" {
			versionReason = "initial"
		}
		_, _ = s.db.ExecContext(ctx, `
			INSERT INTO recipe_versions (source_id, version, recipe_yaml, reason, created_at)
			VALUES (?, ?, ?, ?, ?)`,
			src.ID, src.RecipeVersion, src.RecipeYAML, versionReason, now,
		)
	}
	return nil
}

func (s *Store) scanSource(scanner interface{ Scan(...any) error }) (*Source, error) {
	var src Source
	var tagsJSON string
	var enabled, autoHeal, fullText, proxyMedia int
	var lastFetch, lastSuccess sql.NullTime
	var srcType string

	err := scanner.Scan(
		&src.ID, &src.Slug, &src.Name, &src.Description, &srcType, &src.URL, &src.SiteURL, &src.IconURL, &tagsJSON,
		&enabled, &src.CurrentLevel, &src.RecipeYAML, &src.RecipeVersion, &autoHeal, &fullText,
		&proxyMedia, &src.EgressProfile, &src.InboundAddress, &src.PushToken, &src.ETag, &src.LastModified,
		&src.PollIntervalSec, &src.NextFetchAt, &lastFetch, &lastSuccess, &src.LastStatus, &src.LastError,
		&src.LastLatencyMs, &src.ConsecutiveErrors, &src.CreatedAt, &src.UpdatedAt, &src.ItemCount,
	)
	if err != nil {
		return nil, err
	}
	src.Type = SourceType(srcType)
	src.Enabled = enabled == 1
	src.AutoHeal = autoHeal == 1
	src.FullText = fullText == 1
	src.ProxyMedia = proxyMedia == 1
	_ = json.Unmarshal([]byte(tagsJSON), &src.Tags)
	if src.Tags == nil {
		src.Tags = []string{}
	}
	if lastFetch.Valid {
		t := lastFetch.Time
		src.LastFetchAt = &t
	}
	if lastSuccess.Valid {
		t := lastSuccess.Time
		src.LastSuccessAt = &t
	}
	return &src, nil
}

const sourceSelectColumnsBase = `
	s.id, s.slug, s.name, s.description, s.type, s.url, s.site_url, s.icon_url, s.tags_json,
	s.enabled, s.current_level, s.recipe_yaml, s.recipe_version, s.auto_heal, s.full_text,
	s.proxy_media, s.egress_profile, s.inbound_address, s.push_token, s.etag, s.last_modified,
	s.poll_interval_sec, s.next_fetch_at, s.last_fetch_at, s.last_success_at, s.last_status,
	s.last_error, s.last_latency_ms, s.consecutive_errors, s.created_at, s.updated_at
`

const sourceSelectColumns = sourceSelectColumnsBase + `,
	(SELECT COUNT(1) FROM items i WHERE i.source_id = s.id) AS item_count
`

const sourceSelectColumnsLight = sourceSelectColumnsBase + `,
	0 AS item_count
`

func (s *Store) GetSource(ctx context.Context, idOrSlug string) (*Source, error) {
	row := s.rdb.QueryRowContext(ctx, `SELECT `+sourceSelectColumns+` FROM sources s WHERE s.id = ? OR s.slug = ? LIMIT 1`, idOrSlug, idOrSlug)
	src, err := s.scanSource(row)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err == nil && src != nil {
		if st, trErr := s.GetSourceTranslation(ctx, src.ID); trErr == nil && st != nil {
			src.Translation = st
		}
	}
	return src, err
}

// GetSourceLight fetches source metadata & translation config without running a COUNT(*) over items.
func (s *Store) GetSourceLight(ctx context.Context, idOrSlug string) (*Source, error) {
	row := s.rdb.QueryRowContext(ctx, `SELECT `+sourceSelectColumnsLight+` FROM sources s WHERE s.id = ? OR s.slug = ? LIMIT 1`, idOrSlug, idOrSlug)
	src, err := s.scanSource(row)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err == nil && src != nil {
		if st, trErr := s.GetSourceTranslation(ctx, src.ID); trErr == nil && st != nil {
			src.Translation = st
		}
	}
	return src, err
}

func (s *Store) GetSourceByInboundAddress(ctx context.Context, addr string) (*Source, error) {
	addr = strings.ToLower(strings.TrimSpace(addr))
	row := s.rdb.QueryRowContext(ctx, `SELECT `+sourceSelectColumnsLight+` FROM sources s WHERE s.inbound_address = ? LIMIT 1`, addr)
	src, err := s.scanSource(row)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return src, err
}

// FindSourceByURL looks up an existing source matching rawURL (tolerating trailing slash & host casing).
func (s *Store) FindSourceByURL(ctx context.Context, rawURL string) (*Source, error) {
	target := normalizeSourceURLKey(rawURL)
	if target == "" {
		return nil, nil
	}
	// Fast exact lookup first
	row := s.rdb.QueryRowContext(ctx, `SELECT `+sourceSelectColumnsLight+` FROM sources s WHERE s.url = ? LIMIT 1`, strings.TrimSpace(rawURL))
	if src, err := s.scanSource(row); err == nil && src != nil {
		if st, trErr := s.GetSourceTranslation(ctx, src.ID); trErr == nil && st != nil {
			src.Translation = st
		}
		return src, nil
	}
	// Fallback normalized scan across sources (fast: typically tens to hundreds of sources)
	sources, err := s.ListSources(ctx)
	if err != nil {
		return nil, err
	}
	for i := range sources {
		if normalizeSourceURLKey(sources[i].URL) == target {
			return &sources[i], nil
		}
	}
	return nil, nil
}

func normalizeSourceURLKey(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return ""
	}
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" {
		return strings.ToLower(strings.TrimRight(raw, "/"))
	}
	u.Scheme = strings.ToLower(u.Scheme)
	u.Host = strings.ToLower(u.Host)
	u.Fragment = ""
	u.Path = strings.TrimRight(u.Path, "/")
	return u.String()
}

func (s *Store) ListSources(ctx context.Context) ([]Source, error) {
	rows, err := s.rdb.QueryContext(ctx, `
		SELECT `+sourceSelectColumnsBase+`, COALESCE(ic.cnt, 0) AS item_count
		FROM sources s
		LEFT JOIN (SELECT source_id, COUNT(1) AS cnt FROM items GROUP BY source_id) ic ON ic.source_id = s.id
		ORDER BY s.created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Source
	for rows.Next() {
		src, err := s.scanSource(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *src)
	}
	if out == nil {
		out = []Source{}
	}
	if trMap, trErr := s.ListSourceTranslationsMap(ctx); trErr == nil && len(trMap) > 0 {
		for i := range out {
			if st, ok := trMap[out[i].ID]; ok {
				out[i].Translation = st
			}
		}
	}
	return out, rows.Err()
}

func (s *Store) ListDueSources(ctx context.Context, now time.Time, limit int) ([]Source, error) {
	if limit <= 0 {
		limit = 20
	}
	rows, err := s.rdb.QueryContext(ctx, `
		SELECT `+sourceSelectColumnsLight+`
		FROM sources s
		WHERE s.enabled = 1 AND s.type = 'web' AND s.last_status != 'auth_expired' AND s.next_fetch_at <= ?
		ORDER BY s.next_fetch_at ASC
		LIMIT ?`, now.UTC(), limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Source
	for rows.Next() {
		src, err := s.scanSource(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *src)
	}
	return out, rows.Err()
}

func (s *Store) UpdateSourceMeta(ctx context.Context, src *Source) error {
	src.UpdatedAt = time.Now().UTC()
	if src.NextFetchAt.IsZero() {
		src.NextFetchAt = src.UpdatedAt
	} else {
		src.NextFetchAt = src.NextFetchAt.UTC()
	}
	tagsJSON, _ := json.Marshal(src.Tags)
	_, err := s.db.ExecContext(ctx, `
		UPDATE sources SET
			name = ?, description = ?, url = ?, site_url = ?, tags_json = ?,
			enabled = ?, auto_heal = ?, full_text = ?, proxy_media = ?,
			egress_profile = ?, etag = ?, last_modified = ?,
			poll_interval_sec = ?, next_fetch_at = ?, updated_at = ?
		WHERE id = ?`,
		src.Name, src.Description, src.URL, src.SiteURL, string(tagsJSON),
		boolToInt(src.Enabled), boolToInt(src.AutoHeal), boolToInt(src.FullText), boolToInt(src.ProxyMedia),
		src.EgressProfile, src.ETag, src.LastModified,
		src.PollIntervalSec, src.NextFetchAt, src.UpdatedAt, src.ID,
	)
	return err
}

// UpdateSourceRecipe atomically updates a source's Recipe YAML and records a version snapshot.
func (s *Store) UpdateSourceRecipe(ctx context.Context, sourceID, recipeYAML, level, reason string) (int, error) {
	now := time.Now().UTC()
	var currentVer int
	if err := s.db.QueryRowContext(ctx, `SELECT recipe_version FROM sources WHERE id = ?`, sourceID).Scan(&currentVer); err != nil {
		return 0, err
	}
	nextVer := currentVer + 1
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	if level != "" {
		_, err = tx.ExecContext(ctx, `
			UPDATE sources SET recipe_yaml = ?, recipe_version = ?, current_level = ?, consecutive_errors = 0, last_error = '', next_fetch_at = ?, updated_at = ?
			WHERE id = ?`, recipeYAML, nextVer, level, now, now, sourceID)
	} else {
		_, err = tx.ExecContext(ctx, `
			UPDATE sources SET recipe_yaml = ?, recipe_version = ?, consecutive_errors = 0, last_error = '', next_fetch_at = ?, updated_at = ?
			WHERE id = ?`, recipeYAML, nextVer, now, now, sourceID)
	}
	if err != nil {
		return 0, err
	}
	_, err = tx.ExecContext(ctx, `
		INSERT INTO recipe_versions (source_id, version, recipe_yaml, reason, created_at)
		VALUES (?, ?, ?, ?, ?)`, sourceID, nextVer, recipeYAML, reason, now)
	if err != nil {
		return 0, err
	}
	// Retain newest 20 recipe versions per source to keep SQLite compact on 1C1G VPS.
	_, _ = tx.ExecContext(ctx, `
		DELETE FROM recipe_versions WHERE id IN (
			SELECT id FROM recipe_versions WHERE source_id = ? ORDER BY version DESC LIMIT -1 OFFSET 20
		)`, sourceID)
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return nextVer, nil
}

func (s *Store) ListRecipeVersions(ctx context.Context, sourceID string) ([]RecipeVersion, error) {
	rows, err := s.rdb.QueryContext(ctx, `
		SELECT id, source_id, version, recipe_yaml, reason, created_at
		FROM recipe_versions WHERE source_id = ? ORDER BY version DESC LIMIT 20`, sourceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []RecipeVersion
	for rows.Next() {
		var rv RecipeVersion
		if err := rows.Scan(&rv.ID, &rv.SourceID, &rv.Version, &rv.RecipeYAML, &rv.Reason, &rv.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, rv)
	}
	if out == nil {
		out = []RecipeVersion{}
	}
	return out, rows.Err()
}

func (s *Store) RollbackRecipeVersion(ctx context.Context, sourceID string, version int) (int, error) {
	var yamlStr string
	err := s.db.QueryRowContext(ctx, `SELECT recipe_yaml FROM recipe_versions WHERE source_id = ? AND version = ?`, sourceID, version).Scan(&yamlStr)
	if err != nil {
		return 0, err
	}
	return s.UpdateSourceRecipe(ctx, sourceID, yamlStr, "", fmt.Sprintf("rollback_to_v%d", version))
}

func (s *Store) DeleteSource(ctx context.Context, idOrSlug string) error {
	src, err := s.GetSourceLight(ctx, idOrSlug)
	if err != nil {
		return err
	}
	if src == nil {
		return sql.ErrNoRows
	}
	// ON DELETE CASCADE + items_fts_ad trigger automatically purge items, translations, and FTS5 entries in O(log N).
	_, err = s.db.ExecContext(ctx, `DELETE FROM sources WHERE id = ?`, src.ID)
	return err
}

// RecordFetchResult updates source health, conditional HTTP headers, next scheduled fetch time, and logs telemetry.
// Importantly, it NEVER overwrites the user's configured `poll_interval_sec`.
func (s *Store) RecordFetchResult(ctx context.Context, sourceID, level, status, errMsg, etag, lastMod string, itemsFound, itemsNew int, latencyMs int64, nextPollSec int, nextFetchAt time.Time) error {
	now := time.Now().UTC()
	var err error
	if status == "ok" || status == "not_modified" || status == "healed" {
		_, err = s.db.ExecContext(ctx, `
			UPDATE sources SET
				current_level = CASE WHEN ? != '' THEN ? ELSE current_level END,
				etag = CASE WHEN ? != '' THEN ? ELSE etag END,
				last_modified = CASE WHEN ? != '' THEN ? ELSE last_modified END,
				next_fetch_at = ?,
				last_fetch_at = ?,
				last_success_at = ?,
				last_status = ?,
				last_error = '',
				last_latency_ms = ?,
				consecutive_errors = 0,
				updated_at = ?
			WHERE id = ?`,
			level, level, etag, etag, lastMod, lastMod,
			nextFetchAt.UTC(), now, now, status, latencyMs, now, sourceID,
		)
	} else {
		_, err = s.db.ExecContext(ctx, `
			UPDATE sources SET
				current_level = CASE WHEN ? != '' THEN ? ELSE current_level END,
				next_fetch_at = ?,
				last_fetch_at = ?,
				last_status = ?,
				last_error = ?,
				last_latency_ms = ?,
				consecutive_errors = consecutive_errors + 1,
				updated_at = ?
			WHERE id = ?`,
			level, level, nextFetchAt.UTC(), now, status, errMsg, latencyMs, now, sourceID,
		)
	}
	if err != nil {
		return err
	}
	_, _ = s.db.ExecContext(ctx, `
		INSERT INTO fetch_logs (source_id, level, status, items_found, items_new, latency_ms, error_msg, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		sourceID, level, status, itemsFound, itemsNew, latencyMs, errMsg, now,
	)
	// Periodically prune old fetch logs & reclaim free pages incrementally (1 in every 64 writes).
	if s.logWriteCt.Add(1)%64 == 0 {
		_, _ = s.db.ExecContext(ctx, `DELETE FROM fetch_logs WHERE created_at < ?`, now.Add(-14*24*time.Hour))
		_, _ = s.db.ExecContext(ctx, `PRAGMA incremental_vacuum(64)`)
	}
	return nil
}

// retentionCutoff returns the published_at timestamp of the 500th newest item for a source,
// so older/pinned upstream entries never get infinitely re-inserted, re-hydrated, and pruned.
func (s *Store) retentionCutoff(ctx context.Context, q interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}, sourceID string) (time.Time, bool) {
	var cutoff time.Time
	err := q.QueryRowContext(ctx, `
		SELECT published_at FROM items
		WHERE source_id = ?
		ORDER BY published_at DESC, fetched_at DESC
		LIMIT 1 OFFSET 499`, sourceID).Scan(&cutoff)
	if err != nil || cutoff.IsZero() {
		return time.Time{}, false
	}
	return cutoff.UTC(), true
}

// FilterNewItems returns the subset of candidate items that do not yet exist in SQLite for sourceID
// using a single batched SQL lookup instead of N per-item queries.
func (s *Store) FilterNewItems(ctx context.Context, sourceID string, items []Item) []Item {
	if len(items) == 0 {
		return nil
	}
	type candKey struct {
		guid string
		hash string
	}
	keys := make([]candKey, len(items))
	guids := make([]any, 0, len(items))
	hashes := make([]any, 0, len(items))
	seenG := make(map[string]struct{}, len(items))
	seenH := make(map[string]struct{}, len(items))

	for i, it := range items {
		canon := CanonicalizeURL(it.CanonicalURL)
		guid := it.GUID
		if guid == "" {
			if canon != "" {
				guid = canon
			} else {
				guid = ComputeItemHash(it.Title, "", it.ContentText)
			}
		}
		hash := it.ContentHash
		if hash == "" {
			hash = ComputeItemHash(it.Title, canon, it.ContentText)
		}
		keys[i] = candKey{guid: guid, hash: hash}
		if _, ok := seenG[guid]; !ok {
			seenG[guid] = struct{}{}
			guids = append(guids, guid)
		}
		if _, ok := seenH[hash]; !ok {
			seenH[hash] = struct{}{}
			hashes = append(hashes, hash)
		}
	}

	existingG := make(map[string]struct{}, len(guids))
	existingH := make(map[string]struct{}, len(hashes))
	args := make([]any, 0, 1+len(guids)+len(hashes))
	args = append(args, sourceID)
	args = append(args, guids...)
	args = append(args, hashes...)
	query := fmt.Sprintf(
		`SELECT guid, content_hash FROM items WHERE source_id = ? AND (guid IN (%s) OR content_hash IN (%s))`,
		sqlPlaceholders(len(guids)),
		sqlPlaceholders(len(hashes)),
	)
	if rows, err := s.db.QueryContext(ctx, query, args...); err == nil {
		defer rows.Close()
		for rows.Next() {
			var g, h string
			if rows.Scan(&g, &h) == nil {
				existingG[g] = struct{}{}
				existingH[h] = struct{}{}
			}
		}
	}

	cutoff, hasCutoff := s.retentionCutoff(ctx, s.rdb, sourceID)
	out := make([]Item, 0, len(items))
	for i, it := range items {
		if _, ok := existingG[keys[i].guid]; ok {
			continue
		}
		if _, ok := existingH[keys[i].hash]; ok {
			continue
		}
		if hasCutoff && !it.PublishedAt.IsZero() && it.PublishedAt.UTC().Before(cutoff) {
			continue
		}
		out = append(out, it)
	}
	return out
}

func sqlPlaceholders(n int) string {
	if n <= 0 {
		return "''"
	}
	var b strings.Builder
	b.Grow(n * 2)
	for i := 0; i < n; i++ {
		if i > 0 {
			b.WriteByte(',')
		}
		b.WriteByte('?')
	}
	return b.String()
}

// UpsertItems deduplicates and inserts items into the persistent store + FTS5 index
// using a single batched duplicate lookup inside the transaction, pruning beyond 500 items per source.
// maxPublishedSkew tolerates small upstream clock drift before a future published_at is clamped to now.
const maxPublishedSkew = 15 * time.Minute

func (s *Store) UpsertItems(ctx context.Context, sourceID string, items []Item) (int, error) {
	if len(items) == 0 {
		return 0, nil
	}
	now := time.Now().UTC()
	normalized := make([]Item, 0, len(items))
	hashes := make([]any, 0, len(items))
	guids := make([]any, 0, len(items))
	batchSeenH := make(map[string]struct{}, len(items))
	batchSeenG := make(map[string]struct{}, len(items))

	for _, it := range items {
		it.Title = strings.TrimSpace(it.Title)
		if it.Title == "" {
			continue
		}
		it.CanonicalURL = CanonicalizeURL(it.CanonicalURL)
		if it.GUID == "" {
			if it.CanonicalURL != "" {
				it.GUID = it.CanonicalURL
			} else {
				it.GUID = ComputeItemHash(it.Title, "", it.ContentText)
			}
		}
		if it.ContentHash == "" {
			it.ContentHash = ComputeItemHash(it.Title, it.CanonicalURL, it.ContentText)
		}
		if _, dup := batchSeenH[it.ContentHash]; dup {
			continue
		}
		if _, dup := batchSeenG[it.GUID]; dup {
			continue
		}
		batchSeenH[it.ContentHash] = struct{}{}
		batchSeenG[it.GUID] = struct{}{}
		normalized = append(normalized, it)
		hashes = append(hashes, it.ContentHash)
		guids = append(guids, it.GUID)
	}
	if len(normalized) == 0 {
		return 0, nil
	}

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	// Single batched lookup for already-existing GUIDs & content hashes!
	existingG := make(map[string]struct{}, len(guids))
	existingH := make(map[string]struct{}, len(hashes))
	qArgs := make([]any, 0, 1+len(guids)+len(hashes))
	qArgs = append(qArgs, sourceID)
	qArgs = append(qArgs, guids...)
	qArgs = append(qArgs, hashes...)
	dupQuery := fmt.Sprintf(
		`SELECT guid, content_hash FROM items WHERE source_id = ? AND (guid IN (%s) OR content_hash IN (%s))`,
		sqlPlaceholders(len(guids)),
		sqlPlaceholders(len(hashes)),
	)
	if rows, qErr := tx.QueryContext(ctx, dupQuery, qArgs...); qErr == nil {
		for rows.Next() {
			var g, h string
			if rows.Scan(&g, &h) == nil {
				existingG[g] = struct{}{}
				existingH[h] = struct{}{}
			}
		}
		rows.Close()
	}

	cutoff, hasCutoff := s.retentionCutoff(ctx, tx, sourceID)
	inserted := 0
	for _, it := range normalized {
		if _, ok := existingG[it.GUID]; ok {
			continue
		}
		if _, ok := existingH[it.ContentHash]; ok {
			continue
		}
		if it.PublishedAt.IsZero() || it.PublishedAt.After(now.Add(maxPublishedSkew)) {
			// Future timestamps (misread time zones, scheduled posts) would pin an item above everything else.
			it.PublishedAt = now
		}
		if hasCutoff && it.PublishedAt.UTC().Before(cutoff) {
			// Skip old/pinned items older than the 500-item retention window to avoid insert->prune churn.
			continue
		}
		if it.ID == "" {
			it.ID = uuid.New().String()
		}
		catsJSON, _ := json.Marshal(it.Categories)

		res, err := tx.ExecContext(ctx, `
			INSERT OR IGNORE INTO items (
				id, source_id, guid, canonical_url, title, author, summary,
				content_html, content_text, image_url, enclosure_url, enclosure_type,
				categories_json, content_hash, published_at, fetched_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			it.ID, sourceID, it.GUID, it.CanonicalURL, it.Title, it.Author, it.Summary,
			it.ContentHTML, it.ContentText, it.ImageURL, it.EnclosureURL, it.EnclosureType,
			string(catsJSON), it.ContentHash, it.PublishedAt.UTC(), now,
		)
		if err != nil {
			return inserted, err
		}
		n, _ := res.RowsAffected()
		if n > 0 {
			inserted++
		}
	}
	// Retain newest 500 items per source (items_fts_ad trigger automatically removes pruned FTS rows).
	if inserted > 0 {
		_, _ = tx.ExecContext(ctx, `
			DELETE FROM items WHERE id IN (
				SELECT id FROM items WHERE source_id = ?
				ORDER BY published_at DESC, fetched_at DESC
				LIMIT -1 OFFSET 500
			)`, sourceID)
	}
	if err := tx.Commit(); err != nil {
		return inserted, err
	}
	return inserted, nil
}

// ListItemsBySource returns newest items for a source.
func (s *Store) ListItemsBySource(ctx context.Context, sourceID string, limit int) ([]Item, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	rows, err := s.rdb.QueryContext(ctx, `
		SELECT id, source_id, guid, canonical_url, title, author, summary,
			content_html, content_text, image_url, enclosure_url, enclosure_type,
			categories_json, content_hash, published_at, fetched_at
		FROM items
		WHERE source_id = ?
		ORDER BY published_at DESC, fetched_at DESC
		LIMIT ?`, sourceID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanItems(rows)
}

// ListItemsForVirtualFeed gathers, filters, and optionally deduplicates items across multiple sources.
func (s *Store) ListItemsForVirtualFeed(ctx context.Context, vf *VirtualFeed) ([]Item, error) {
	limit := vf.MaxItems
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	query := `
		SELECT id, source_id, guid, canonical_url, title, author, summary,
			content_html, content_text, image_url, enclosure_url, enclosure_type,
			categories_json, content_hash, published_at, fetched_at
		FROM items`
	var args []any
	if len(vf.SourceIDs) > 0 {
		ph := make([]string, len(vf.SourceIDs))
		for i, id := range vf.SourceIDs {
			ph[i] = "?"
			args = append(args, id)
		}
		query += ` WHERE source_id IN (` + strings.Join(ph, ",") + `)`
	}
	query += ` ORDER BY published_at DESC, fetched_at DESC LIMIT ?`
	// Fetch extra rows to accommodate keyword filtering & dedup.
	args = append(args, limit*4)

	rows, err := s.rdb.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	raw, err := scanItems(rows)
	if err != nil {
		return nil, err
	}

	seenHashes := make(map[string]struct{}, len(raw))
	out := make([]Item, 0, limit)
	for _, it := range raw {
		haystack := strings.ToLower(it.Title + " " + it.Summary + " " + it.ContentText)
		if len(vf.IncludeKeywords) > 0 {
			matched := false
			for _, kw := range vf.IncludeKeywords {
				kw = strings.ToLower(strings.TrimSpace(kw))
				if kw != "" && strings.Contains(haystack, kw) {
					matched = true
					break
				}
			}
			if !matched {
				continue
			}
		}
		excluded := false
		for _, kw := range vf.ExcludeKeywords {
			kw = strings.ToLower(strings.TrimSpace(kw))
			if kw != "" && strings.Contains(haystack, kw) {
				excluded = true
				break
			}
		}
		if excluded {
			continue
		}
		if vf.Deduplicate {
			if _, ok := seenHashes[it.ContentHash]; ok {
				continue
			}
			seenHashes[it.ContentHash] = struct{}{}
		}
		out = append(out, it)
		if len(out) >= limit {
			break
		}
	}
	return out, nil
}

// sanitizeFTSQuery safely quotes user input for SQLite FTS5 MATCH so operators like '-', '+', ':', '*' never cause syntax errors.
func sanitizeFTSQuery(raw string) string {
	fields := strings.Fields(raw)
	if len(fields) == 0 {
		return ""
	}
	quoted := make([]string, 0, len(fields))
	for _, f := range fields {
		clean := strings.ReplaceAll(f, `"`, `""`)
		if clean != "" {
			quoted = append(quoted, `"`+clean+`"`)
		}
	}
	return strings.Join(quoted, " ")
}

// SearchItems performs full-text search via SQLite FTS5 with safe query escaping.
func (s *Store) SearchItems(ctx context.Context, q string, limit int) ([]Item, error) {
	safeQ := sanitizeFTSQuery(q)
	if safeQ == "" {
		return []Item{}, nil
	}
	if limit <= 0 || limit > 100 {
		limit = 30
	}
	rows, err := s.rdb.QueryContext(ctx, `
		SELECT i.id, i.source_id, i.guid, i.canonical_url, i.title, i.author, i.summary,
			i.content_html, i.content_text, i.image_url, i.enclosure_url, i.enclosure_type,
			i.categories_json, i.content_hash, i.published_at, i.fetched_at
		FROM items i
		INNER JOIN items_fts f ON f.rowid = i.rowid
		WHERE items_fts MATCH ?
		ORDER BY i.published_at DESC
		LIMIT ?`, safeQ, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanItems(rows)
}

func scanItems(rows *sql.Rows) ([]Item, error) {
	var out []Item
	for rows.Next() {
		var it Item
		var catsJSON string
		if err := rows.Scan(
			&it.ID, &it.SourceID, &it.GUID, &it.CanonicalURL, &it.Title, &it.Author, &it.Summary,
			&it.ContentHTML, &it.ContentText, &it.ImageURL, &it.EnclosureURL, &it.EnclosureType,
			&catsJSON, &it.ContentHash, &it.PublishedAt, &it.FetchedAt,
		); err != nil {
			return nil, err
		}
		_ = json.Unmarshal([]byte(catsJSON), &it.Categories)
		out = append(out, it)
	}
	if out == nil {
		out = []Item{}
	}
	return out, rows.Err()
}

// --- Credentials Vault persistence ---

func (s *Store) UpsertCredential(ctx context.Context, domain, label, encryptedBlob string) (*Credential, error) {
	now := time.Now().UTC()
	domain = strings.ToLower(strings.TrimSpace(domain))
	id := uuid.New().String()
	_, err := s.db.ExecContext(ctx, `
		INSERT INTO credentials (id, domain, label, encrypted_blob, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?)
		ON CONFLICT(domain) DO UPDATE SET
			label = excluded.label,
			encrypted_blob = excluded.encrypted_blob,
			updated_at = excluded.updated_at`,
		id, domain, label, encryptedBlob, now, now)
	if err != nil {
		return nil, err
	}
	return s.GetCredentialByDomain(ctx, domain)
}

func (s *Store) GetCredentialByDomain(ctx context.Context, domain string) (*Credential, error) {
	domain = strings.ToLower(strings.TrimSpace(domain))
	var c Credential
	err := s.rdb.QueryRowContext(ctx, `
		SELECT id, domain, label, encrypted_blob, created_at, updated_at
		FROM credentials WHERE domain = ? LIMIT 1`, domain).Scan(
		&c.ID, &c.Domain, &c.Label, &c.EncryptedBlob, &c.CreatedAt, &c.UpdatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return &c, err
}

func (s *Store) ListCredentials(ctx context.Context) ([]Credential, error) {
	rows, err := s.rdb.QueryContext(ctx, `SELECT id, domain, label, encrypted_blob, created_at, updated_at FROM credentials ORDER BY domain ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Credential
	for rows.Next() {
		var c Credential
		if err := rows.Scan(&c.ID, &c.Domain, &c.Label, &c.EncryptedBlob, &c.CreatedAt, &c.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	if out == nil {
		out = []Credential{}
	}
	return out, rows.Err()
}

func urlMatchesDomain(rawURL, dom string) bool {
	low := strings.ToLower(strings.TrimSpace(rawURL))
	if low == "" || dom == "" {
		return false
	}
	if dom == "mp.weixin.qq.com" && strings.HasPrefix(low, "wechat://") {
		return true
	}
	if dom == "x.com" && strings.HasPrefix(low, "x://") {
		return true
	}
	if !strings.Contains(low, "://") {
		low = "https://" + low
	}
	u, err := url.Parse(low)
	if err != nil {
		return false
	}
	h := strings.ToLower(strings.TrimSuffix(u.Hostname(), "."))
	if h == "" {
		return false
	}
	if h == dom || strings.HasSuffix(h, "."+dom) {
		return true
	}
	if dom == "x.com" && (h == "twitter.com" || strings.HasSuffix(h, ".twitter.com") || h == "fxtwitter.com" || strings.HasSuffix(h, ".fxtwitter.com")) {
		return true
	}
	return false
}

// ResetAuthExpiredByDomain revives any sources paused with `auth_expired` for the given domain
// right after fresh BYOC cookies/tokens are uploaded to the Credential Vault.
func (s *Store) ResetAuthExpiredByDomain(ctx context.Context, domain string) ([]Source, error) {
	dom := strings.ToLower(strings.TrimSpace(domain))
	if dom == "" {
		return nil, nil
	}
	all, err := s.ListSources(ctx)
	if err != nil {
		return nil, err
	}
	now := time.Now().UTC()
	var revived []Source
	for _, src := range all {
		if src.LastStatus != "auth_expired" && src.ConsecutiveErrors == 0 {
			continue
		}
		matches := urlMatchesDomain(src.URL, dom) || urlMatchesDomain(src.SiteURL, dom)
		if !matches && dom == "mp.weixin.qq.com" && strings.Contains(strings.ToLower(src.RecipeYAML), "wechat://") {
			matches = true
		}
		if matches {
			_, _ = s.db.ExecContext(ctx, `
				UPDATE sources SET last_status = 'pending', last_error = '', consecutive_errors = 0, next_fetch_at = ?, updated_at = ?
				WHERE id = ?`, now, now, src.ID)
			src.LastStatus = "pending"
			src.ConsecutiveErrors = 0
			revived = append(revived, src)
		}
	}
	return revived, nil
}

func (s *Store) DeleteCredential(ctx context.Context, idOrDomain string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM credentials WHERE id = ? OR domain = ?`, idOrDomain, strings.ToLower(idOrDomain))
	return err
}

// --- Virtual Feeds ---

func (s *Store) CreateVirtualFeed(ctx context.Context, vf *VirtualFeed) error {
	now := time.Now().UTC()
	if vf.ID == "" {
		vf.ID = uuid.New().String()
	}
	if vf.Slug == "" {
		vf.Slug = MakeSlug(vf.Name)
	}
	var exists int
	_ = s.db.QueryRowContext(ctx, `SELECT COUNT(1) FROM virtual_feeds WHERE slug = ?`, vf.Slug).Scan(&exists)
	if exists > 0 {
		vf.Slug = fmt.Sprintf("%s-%s", vf.Slug, uuid.New().String()[:6])
	}
	if vf.MaxItems <= 0 {
		vf.MaxItems = 50
	}
	vf.CreatedAt = now
	vf.UpdatedAt = now
	srcJSON, _ := json.Marshal(vf.SourceIDs)
	incJSON, _ := json.Marshal(vf.IncludeKeywords)
	excJSON, _ := json.Marshal(vf.ExcludeKeywords)

	_, err := s.db.ExecContext(ctx, `
		INSERT INTO virtual_feeds (id, slug, name, description, source_ids_json, include_keywords_json, exclude_keywords_json, deduplicate, max_items, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		vf.ID, vf.Slug, vf.Name, vf.Description, string(srcJSON), string(incJSON), string(excJSON),
		boolToInt(vf.Deduplicate), vf.MaxItems, vf.CreatedAt, vf.UpdatedAt,
	)
	return err
}

func (s *Store) GetVirtualFeed(ctx context.Context, idOrSlug string) (*VirtualFeed, error) {
	var vf VirtualFeed
	var srcJSON, incJSON, excJSON string
	var dedup int
	err := s.rdb.QueryRowContext(ctx, `
		SELECT id, slug, name, description, source_ids_json, include_keywords_json, exclude_keywords_json, deduplicate, max_items, created_at, updated_at
		FROM virtual_feeds WHERE id = ? OR slug = ? LIMIT 1`, idOrSlug, idOrSlug).Scan(
		&vf.ID, &vf.Slug, &vf.Name, &vf.Description, &srcJSON, &incJSON, &excJSON, &dedup, &vf.MaxItems, &vf.CreatedAt, &vf.UpdatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	vf.Deduplicate = dedup == 1
	_ = json.Unmarshal([]byte(srcJSON), &vf.SourceIDs)
	_ = json.Unmarshal([]byte(incJSON), &vf.IncludeKeywords)
	_ = json.Unmarshal([]byte(excJSON), &vf.ExcludeKeywords)
	return &vf, nil
}

func (s *Store) ListVirtualFeeds(ctx context.Context) ([]VirtualFeed, error) {
	rows, err := s.rdb.QueryContext(ctx, `
		SELECT id, slug, name, description, source_ids_json, include_keywords_json, exclude_keywords_json, deduplicate, max_items, created_at, updated_at
		FROM virtual_feeds ORDER BY created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []VirtualFeed
	for rows.Next() {
		var vf VirtualFeed
		var srcJSON, incJSON, excJSON string
		var dedup int
		if err := rows.Scan(&vf.ID, &vf.Slug, &vf.Name, &vf.Description, &srcJSON, &incJSON, &excJSON, &dedup, &vf.MaxItems, &vf.CreatedAt, &vf.UpdatedAt); err != nil {
			return nil, err
		}
		vf.Deduplicate = dedup == 1
		_ = json.Unmarshal([]byte(srcJSON), &vf.SourceIDs)
		_ = json.Unmarshal([]byte(incJSON), &vf.IncludeKeywords)
		_ = json.Unmarshal([]byte(excJSON), &vf.ExcludeKeywords)
		out = append(out, vf)
	}
	if out == nil {
		out = []VirtualFeed{}
	}
	return out, rows.Err()
}

func (s *Store) DeleteVirtualFeed(ctx context.Context, idOrSlug string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM virtual_feeds WHERE id = ? OR slug = ?`, idOrSlug, idOrSlug)
	return err
}

// --- Fetch Logs & Dashboard Stats ---

func (s *Store) ListFetchLogs(ctx context.Context, sourceID string, limit int) ([]FetchLog, error) {
	if limit <= 0 || limit > 100 {
		limit = 30
	}
	var rows *sql.Rows
	var err error
	if sourceID != "" {
		rows, err = s.rdb.QueryContext(ctx, `
			SELECT id, source_id, level, status, items_found, items_new, latency_ms, error_msg, created_at
			FROM fetch_logs WHERE source_id = ? ORDER BY created_at DESC LIMIT ?`, sourceID, limit)
	} else {
		rows, err = s.rdb.QueryContext(ctx, `
			SELECT id, source_id, level, status, items_found, items_new, latency_ms, error_msg, created_at
			FROM fetch_logs ORDER BY created_at DESC LIMIT ?`, limit)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []FetchLog
	for rows.Next() {
		var l FetchLog
		if err := rows.Scan(&l.ID, &l.SourceID, &l.Level, &l.Status, &l.ItemsFound, &l.ItemsNew, &l.LatencyMs, &l.ErrorMsg, &l.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, l)
	}
	if out == nil {
		out = []FetchLog{}
	}
	return out, rows.Err()
}

func (s *Store) GetStats(ctx context.Context) (*DashboardStats, error) {
	st := &DashboardStats{}
	_ = s.rdb.QueryRowContext(ctx, `SELECT COUNT(1) FROM sources`).Scan(&st.TotalSources)
	_ = s.rdb.QueryRowContext(ctx, `SELECT COUNT(1) FROM sources WHERE consecutive_errors = 0 AND last_status != 'auth_expired'`).Scan(&st.HealthySources)
	_ = s.rdb.QueryRowContext(ctx, `SELECT COUNT(1) FROM sources WHERE consecutive_errors > 0`).Scan(&st.ErrorSources)
	_ = s.rdb.QueryRowContext(ctx, `SELECT COUNT(1) FROM sources WHERE last_status = 'auth_expired'`).Scan(&st.AuthExpiredSources)
	_ = s.rdb.QueryRowContext(ctx, `SELECT COUNT(1) FROM items`).Scan(&st.TotalItems)
	_ = s.rdb.QueryRowContext(ctx, `SELECT COUNT(1) FROM virtual_feeds`).Scan(&st.VirtualFeeds)
	_ = s.rdb.QueryRowContext(ctx, `SELECT COUNT(1) FROM credentials`).Scan(&st.CredentialsCount)

	now := time.Now().UTC()
	since := now.Add(-24 * time.Hour)

	// Build 12 two-hour visual buckets covering the last 24h for clean dashboard charts.
	buckets := make([]HourlyBucket, 12)
	bucketStart := now.Truncate(time.Hour).Add(-22 * time.Hour)
	for i := 0; i < 12; i++ {
		buckets[i] = HourlyBucket{Hour: bucketStart.Add(time.Duration(i*2) * time.Hour).Format("15:00")}
	}

	var notMod int
	var totalLatency int64
	var latencyCount int64
	if rows, err := s.rdb.QueryContext(ctx, `
		SELECT status, items_new, latency_ms, created_at
		FROM fetch_logs WHERE created_at >= ?`, since); err == nil {
		defer rows.Close()
		for rows.Next() {
			var status string
			var itemsNew int
			var lat int64
			var ts time.Time
			if rows.Scan(&status, &itemsNew, &lat, &ts) != nil {
				continue
			}
			st.FetchesLast24h++
			st.ItemsNew24h += itemsNew
			if lat > 0 {
				totalLatency += lat
				latencyCount++
			}
			switch status {
			case "not_modified":
				notMod++
			case "healed":
				st.HealsLast24h++
			}
			idx := int(ts.UTC().Sub(bucketStart) / (2 * time.Hour))
			if idx >= 0 && idx < len(buckets) {
				buckets[idx].ItemsNew += itemsNew
				switch status {
				case "ok", "healed":
					buckets[idx].OK++
				case "not_modified":
					buckets[idx].NotModified++
				default:
					buckets[idx].Error++
				}
			}
		}
	}
	if st.FetchesLast24h > 0 {
		st.NotModifiedRate24 = float64(notMod) / float64(st.FetchesLast24h)
	}
	if latencyCount > 0 {
		st.AvgLatencyMs24h = totalLatency / latencyCount
	}
	st.HourlyActivity = buckets
	return st, nil
}

func boolToInt(b bool) int {
	if b {
		return 1
	}
	return 0
}
