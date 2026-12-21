export type TabId = 'discover' | 'social' | 'sources' | 'translate' | 'vfeeds' | 'vault' | 'search'

export interface WorkerHealth {
  status: string
  profile?: string
  available_levels?: string[]
  llm_configured?: boolean
  llm_model?: string
}

export interface HealthResponse {
  public_url?: string
  go_alloc_mb?: number
  uptime_seconds?: number
  panel_https_only?: boolean
  domain?: string
  smtp_domain?: string
  smtp_enabled?: boolean
  worker?: WorkerHealth
}

export interface HourlyActivityBucket {
  hour: string
  ok: number
  not_modified: number
  error: number
  items_new: number
}

export interface StatsResponse {
  total_sources: number
  healthy_sources: number
  auth_expired_sources: number
  error_sources: number
  virtual_feeds: number
  total_items: number
  items_new_24h: number
  not_modified_rate_24h: number
  avg_latency_ms_24h: number
  fetches_last_24h: number
  hourly_activity?: HourlyActivityBucket[]
}

export interface PreviewItem {
  title: string
  canonical_url?: string
  summary?: string
  content_text?: string
  content_html?: string
  author?: string
  published_at?: string
  image_url?: string
  enclosure_url?: string
  enclosure_type?: string
}

export interface DiscoverResponse {
  name?: string
  description?: string
  resolved_url?: string
  site_url?: string
  level_used?: string
  strategy?: string
  used_ai?: boolean
  recipe_yaml?: string
  validation_notes?: string[]
  preview_items?: PreviewItem[]
  auth_expired?: boolean
  error?: string
}

export interface PresetItem {
  name: string
  description?: string
  url: string
  min_level?: string
  full_text?: boolean
  proxy_media?: boolean
  recipe_yaml?: string
}

export interface SourceTranslation {
  enabled: boolean
  translator_id: string
  target_lang: string
  mode: 'bilingual' | 'translated_only'
  translate_body: boolean
}

export interface Source {
  id: string
  name: string
  slug: string
  type: 'web' | 'newsletter' | 'push' | string
  url?: string
  site_url?: string
  inbound_address?: string
  push_token?: string
  current_level?: string
  poll_interval_sec: number
  enabled: boolean
  full_text: boolean
  proxy_media: boolean
  auto_heal: boolean
  egress_profile?: string
  tags?: string[]
  recipe_yaml?: string
  recipe_version?: number
  item_count: number
  last_status?: string
  last_error?: string
  last_latency_ms?: number
  last_fetch_at?: string
  next_fetch_at?: string
  translation?: SourceTranslation
}

export interface RecipeVersion {
  version: number
  reason?: string
  created_at?: string
}

export interface SocialPlatformStatus {
  id: string
  name: string
  has_credential: boolean
  auth_expired_count: number
  source_count: number
}

export interface XChannelsStatus {
  ssr_relay_ready?: boolean
  zero_login_ready?: boolean
  fx_timeline_ready?: boolean
  gnews_search_ready?: boolean
  trends_ready?: boolean
  news_ready?: boolean
  gnews_decode_cache?: number
  ssr_relay_state?: string
  syndication_list_ready?: boolean
  byoc_graphql_ready?: boolean
  api_v2_ready?: boolean
  bridge_ready?: boolean
  bridge_count?: number
  twitterapi_io_ready?: boolean
}

export interface TelegramChannelsStatus {
  zero_login_ready?: boolean
  web_preview_ready?: boolean
  embed_ready?: boolean
  bridge_ready?: boolean
  bridge_count?: number
  proxy_ready?: boolean
}

export interface SocialStatusResponse {
  platforms?: SocialPlatformStatus[]
  x_channels?: XChannelsStatus
  telegram_channels?: TelegramChannelsStatus
  default_proxy_set?: boolean
  alert_webhook_enabled?: boolean
}

export interface WeChatAccount {
  nickname: string
  alias?: string
  fakeid: string
  signature?: string
}

export interface Translator {
  id: string
  name: string
  provider: 'llm' | 'deepl' | 'google' | 'azure'
  base_url?: string
  model?: string
  default_target_lang: string
  system_prompt?: string
  is_default: boolean
  has_api_key?: boolean
  api_key_hint?: string
}

export interface TranslatorTestResult {
  ok: boolean
  latency_ms?: number
  sample_in?: string
  sample_out?: string
  error?: string
}

export interface VirtualFeed {
  id: string
  name: string
  slug: string
  source_ids?: string[]
  include_keywords?: string[]
  exclude_keywords?: string[]
}

export interface CredentialItem {
  id: string
  domain: string
  label?: string
  updated_at?: string
}

export interface FetchLog {
  source_id: string
  source_name?: string
  status: string
  level?: string
  items_found?: number
  items_new?: number
  latency_ms?: number
  created_at?: string
  error_msg?: string
}

export interface RSSProbeCandidate {
  url: string
  title?: string
  type?: string
}

export interface RSSProbeResponse {
  ok: boolean
  error?: string
  title?: string
  description?: string
  feed_url?: string
  site_url?: string
  icon_url?: string
  suggested_slug?: string
  feed_type?: string
  feed_version?: string
  level_used?: string
  item_count?: number
  latency_ms?: number
  notes?: string[]
  existing_source?: { id?: string; name: string; slug?: string; rss_url: string }
  discovered_feeds?: RSSProbeCandidate[]
  preview_items?: PreviewItem[]
}

export interface RSSImportResponse {
  source: { id: string; name: string; slug?: string }
  feed_urls: { rss: string; atom: string; json: string }
  items_imported: number
  translation?: SourceTranslation
  translation_result?: { translated?: number; failed?: number }
  translation_error?: string
}

export interface OPMLFeedEntry {
  url: string
  name: string
  site_url?: string
  description?: string
  category?: string
  already_exists?: boolean
  existing_rss_url?: string
  self_loop?: boolean
}

export interface OPMLParseResponse {
  format: string
  total: number
  existing_count: number
  feeds: OPMLFeedEntry[]
}

export interface RSSBatchItemResult {
  name: string
  url: string
  status: 'imported' | 'skipped' | 'error'
  items_imported?: number
  feed_urls?: { rss?: string }
  error?: string
}

export interface RSSBatchImportResponse {
  imported: number
  skipped: number
  failed: number
  translation_queued?: number
  results: RSSBatchItemResult[]
}

export interface VisualFieldRule {
  path: string
  attr?: string
}

export type VisualFieldKey = 'title' | 'summary' | 'image' | 'published_at' | 'author' | 'link'

export interface VisualSnapshotResponse {
  ok: boolean
  error?: string
  session_id?: string
  url?: string
  final_url?: string
  title?: string
  description?: string
  level_used?: string
  latency_ms?: number
  frame_url?: string
  warnings?: string[]
  suggested_item_selector?: string
  suggested_fields?: Partial<Record<VisualFieldKey, VisualFieldRule>>
  suggested_items?: PreviewItem[]
  suggested_recipe_yaml?: string
  suggested_rss_xml?: string
}

export interface VisualPreviewResponse {
  ok: boolean
  error?: string
  items?: PreviewItem[]
  recipe_yaml?: string
  rss_xml?: string
  warnings?: string[]
}
