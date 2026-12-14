import { useEffect, useRef, useState } from 'react'
import {
  GlassActionButton,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassTabs,
} from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  ArrowUpRight01Icon,
  BookOpen01Icon,
  Copy01Icon,
  Cursor02Icon,
  Download01Icon,
  Mail01Icon,
  Share08Icon,
  SparklesIcon,
  Upload01Icon,
} from '@/components/Icons'
import { GLASS, Panel, PanelHeader, Pill, PreviewCard, StatusDot } from '@/components/ui'
import { api, copyText, downloadOPML, LANG_OPTIONS, POLL_OPTIONS, SCOPE_OPTIONS } from '@/lib/api'
import type {
  DiscoverResponse,
  HealthResponse,
  OPMLFeedEntry,
  OPMLParseResponse,
  PresetItem,
  RSSBatchImportResponse,
  RSSBatchItemResult,
  RSSImportResponse,
  RSSProbeResponse,
  Source,
  StatsResponse,
  TabId,
  Translator,
} from '@/lib/types'

export type WorkbenchMode = 'discover' | 'visual' | 'import' | 'channels'

interface OverviewPanelProps {
  health: HealthResponse | null
  stats: StatsResponse | null
  presets: PresetItem[]
  translators: Translator[]
  publicURL: string
  workbenchMode: WorkbenchMode
  onWorkbenchModeChange: (m: WorkbenchMode) => void
  importTrPreEnabled: boolean
  onClearImportTrPreEnabled: () => void
  onOpenVisual: (url: string) => void
  onOpenReaderById: (sourceId: string) => void
  onNavigate: (tab: TabId) => void
  onDataChanged: () => Promise<void>
}

const DISCOVER_SAMPLES = [
  { label: 'Hacker News', url: 'https://news.ycombinator.com' },
  { label: 'HF 论文', url: 'https://huggingface.co/papers' },
  { label: '阮一峰博客', url: 'https://www.ruanyifeng.com/blog/' },
  { label: 'X · @op7418', url: 'https://x.com/op7418' },
  { label: 'Bluesky', url: 'https://bsky.app/profile/bsky.app' },
]

const VISUAL_SAMPLES = [
  { label: 'Hacker News', url: 'https://news.ycombinator.com' },
  { label: 'GitHub Trending', url: 'https://github.com/trending' },
  { label: 'HF 论文', url: 'https://huggingface.co/papers' },
  { label: '阮一峰博客', url: 'https://www.ruanyifeng.com/blog/' },
  { label: 'Lobsters', url: 'https://lobste.rs' },
]

const RSS_SAMPLES = [
  { label: 'Cloudflare', url: 'https://blog.cloudflare.com/rss/' },
  { label: 'Hacker News', url: 'https://news.ycombinator.com/rss' },
  { label: '阮一峰 Atom', url: 'https://www.ruanyifeng.com/blog/atom.xml' },
  { label: 'GitHub Blog', url: 'https://github.blog/feed/' },
]

export function OverviewPanel({
  health,
  stats,
  presets,
  translators,
  publicURL,
  workbenchMode,
  onWorkbenchModeChange,
  importTrPreEnabled,
  onClearImportTrPreEnabled,
  onOpenVisual,
  onOpenReaderById,
  onNavigate,
  onDataChanged,
}: OverviewPanelProps) {
  // --- Mode 1: Discover ---
  const [discUrl, setDiscUrl] = useState('')
  const [discFullText, setDiscFullText] = useState(false)
  const [discProxy, setDiscProxy] = useState(true)
  const [discHint, setDiscHint] = useState('')
  const [discForceAI, setDiscForceAI] = useState(false)
  const [discRes, setDiscRes] = useState<DiscoverResponse | null>(null)
  const [saveName, setSaveName] = useState('')
  const [savePoll, setSavePoll] = useState('0')
  const [saveRecipe, setSaveRecipe] = useState('')
  const [savingDisc, setSavingDisc] = useState(false)
  const [discActionKey, setDiscActionKey] = useState(0)

  // --- Mode 2: Visual entry ---
  const [visUrl, setVisUrl] = useState('')

  // --- Mode 3: RSS / OPML Import ---
  const [impSubMode, setImpSubMode] = useState<'single' | 'batch'>('single')
  const [impUrl, setImpUrl] = useState('')
  const [impProxyUrl, setImpProxyUrl] = useState('')
  const [impHeadersText, setImpHeadersText] = useState('')
  const [probing, setProbing] = useState(false)
  const [probe, setProbe] = useState<RSSProbeResponse | null>(null)
  const [impName, setImpName] = useState('')
  const [impSlug, setImpSlug] = useState('')
  const [impPoll, setImpPoll] = useState('0')
  const [impFullText, setImpFullText] = useState(false)
  const [impProxy, setImpProxy] = useState(true)
  const [impTrEnabled, setImpTrEnabled] = useState(false)
  const [impTrMode, setImpTrMode] = useState<'bilingual' | 'translated_only'>('bilingual')
  const [impTrLang, setImpTrLang] = useState('zh-CN')
  const [impTrEngine, setImpTrEngine] = useState('')
  const [impTrScope, setImpTrScope] = useState('1')
  const [impTrNow, setImpTrNow] = useState(true)
  const [importingSingle, setImportingSingle] = useState(false)
  const [impCreated, setImpCreated] = useState<RSSImportResponse | null>(null)

  // Batch OPML
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [opmlFileInfo, setOpmlFileInfo] = useState('')
  const [batchText, setBatchText] = useState('')
  const [parsingBatch, setParsingBatch] = useState(false)
  const [batchParsed, setBatchParsed] = useState<OPMLParseResponse | null>(null)
  const [selectedBatchUrls, setSelectedBatchUrls] = useState<Set<string>>(new Set())
  const [batchSkipDup, setBatchSkipDup] = useState(true)
  const [batchFullText, setBatchFullText] = useState(false)
  const [batchProxy, setBatchProxy] = useState(true)
  const [batchTrEnabled, setBatchTrEnabled] = useState(false)
  const [batchTrMode, setBatchTrMode] = useState<'bilingual' | 'translated_only'>('bilingual')
  const [batchTrLang, setBatchTrLang] = useState('zh-CN')
  const [batchTrEngine, setBatchTrEngine] = useState('')
  const [batchTrScope, setBatchTrScope] = useState('1')
  const [importingBatch, setImportingBatch] = useState(false)
  const [batchProgress, setBatchProgress] = useState('')
  const [batchResults, setBatchResults] = useState<{
    imported: number
    skipped: number
    failed: number
    translation_queued: number
    results: RSSBatchItemResult[]
  } | null>(null)

  // --- Mode 4: Channels (Newsletter / Push / Presets) ---
  const [nlName, setNlName] = useState('')
  const [nlCreating, setNlCreating] = useState(false)
  const [nlCreated, setNlCreated] = useState<{ id: string; address: string; rss: string } | null>(null)
  const [pushName, setPushName] = useState('')
  const [pushCreating, setPushCreating] = useState(false)
  const [pushCreated, setPushCreated] = useState<{ id: string; token: string; rss: string } | null>(null)
  const [presetBusy, setPresetBusy] = useState<string | null>(null)

  useEffect(() => {
    if (importTrPreEnabled) {
      setImpTrEnabled(true)
      setBatchTrEnabled(true)
      onClearImportTrPreEnabled()
    }
  }, [importTrPreEnabled, onClearImportTrPreEnabled])

  // --- Telemetry derived metrics ---
  const totalSrc = stats?.total_sources ?? 0
  const healthySrc = stats?.healthy_sources ?? 0
  const expiredSrc = stats?.auth_expired_sources ?? 0
  const errSrc = stats?.error_sources ?? 0
  const healthPct = totalSrc > 0 ? Math.round((healthySrc / totalSrc) * 100) : 100
  const cacheHitPct = Math.round((stats?.not_modified_rate_24h ?? 0) * 100)

  const buckets =
    stats?.hourly_activity && stats.hourly_activity.length > 0
      ? stats.hourly_activity
      : Array.from({ length: 12 }, (_, i) => ({
          hour: `${String(i * 2).padStart(2, '0')}:00`,
          ok: 0,
          not_modified: 0,
          error: 0,
          items_new: 0,
        }))
  const maxBucket = Math.max(1, ...buckets.map((b) => b.ok + b.not_modified + b.error))

  const baseUrl = (publicURL || location.origin).replace(/\/$/, '')
  const engineOptions = [
    { value: '', label: '默认引擎' },
    ...translators.map((t) => ({ value: t.id, label: `${t.name} (${t.provider})` })),
  ]

  // --- Actions ---
  const runDiscover = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? discUrl).trim()
    if (!target) {
      toast.warning('请输入网页链接')
      throw new Error('empty')
    }
    if (overrideUrl !== undefined) setDiscUrl(overrideUrl)
    const res = await api<DiscoverResponse>('/api/v1/discover', {
      method: 'POST',
      body: JSON.stringify({
        url: target,
        hint: discHint.trim() || undefined,
        full_text: discFullText,
        proxy_media: discProxy,
        force_ai: discForceAI || undefined,
      }),
    })
    setDiscRes(res)
    setSaveName(res.name || target)
    setSaveRecipe(res.recipe_yaml || '')
    if (res.error && !(res.preview_items && res.preview_items.length)) {
      toast.error(res.error)
    } else {
      toast.success(`识别完成 · ${(res.preview_items || []).length} 条`)
    }
  }

  const saveDiscovered = async () => {
    if (!discRes) return
    setSavingDisc(true)
    try {
      const res = await api<{ feed_urls?: { rss?: string } }>('/api/v1/sources', {
        method: 'POST',
        body: JSON.stringify({
          name: saveName.trim() || discRes.name || discUrl.trim(),
          description: discRes.description || '',
          url: discRes.resolved_url || discUrl.trim(),
          site_url: discRes.site_url || discRes.resolved_url || discUrl.trim(),
          current_level: discRes.level_used || 'L0',
          recipe_yaml: saveRecipe,
          full_text: discFullText,
          proxy_media: discProxy,
          poll_minutes: parseInt(savePoll, 10) || 0,
          initial_items: discRes.preview_items || [],
        }),
      })
      const rss = res.feed_urls?.rss || ''
      if (rss) await copyText(rss, '订阅成功，已复制 RSS')
      else toast.success('订阅成功')
      await onDataChanged()
    } catch (err) {
      toast.error((err as Error).message || '保存失败')
    } finally {
      setSavingDisc(false)
    }
  }

  const parseHeadersJSON = (): Record<string, string> | undefined => {
    const raw = impHeadersText.trim()
    if (!raw) return undefined
    try {
      const obj = JSON.parse(raw)
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
        toast.warning('自定义请求头需为 JSON 对象')
        return undefined
      }
      return obj as Record<string, string>
    } catch {
      toast.warning('自定义请求头 JSON 格式有误')
      return undefined
    }
  }

  const runRssProbe = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? impUrl).trim()
    if (!target) {
      toast.warning('请输入 RSS / Atom / JSON Feed 链接')
      return
    }
    if (overrideUrl !== undefined) setImpUrl(overrideUrl)
    const headers = parseHeadersJSON()
    if (impHeadersText.trim() && !headers) return

    setProbing(true)
    setImpCreated(null)
    try {
      const res = await api<RSSProbeResponse>('/api/v1/rss/probe', {
        method: 'POST',
        body: JSON.stringify({
          url: target,
          headers,
          proxy_url: impProxyUrl.trim() || undefined,
        }),
      })
      if (!res.ok) {
        toast.error(res.error || '解析 RSS 失败')
        setProbe(null)
        return
      }
      setProbe(res)
      setImpName(res.title || target)
      setImpSlug(res.suggested_slug || '')
      toast.success(`解析成功 · ${res.item_count || 0} 条`)
    } catch (err) {
      toast.error((err as Error).message || '解析失败')
    } finally {
      setProbing(false)
    }
  }

  const quickEnableGoogleTranslator = async () => {
    try {
      await api('/api/v1/translators', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Google 免密翻译',
          provider: 'google',
          default_target_lang: 'zh-CN',
          is_default: true,
        }),
      })
      toast.success('已启用 Google 免密翻译')
      await onDataChanged()
    } catch (err) {
      toast.error((err as Error).message || '创建失败')
    }
  }

  const confirmSingleImport = async () => {
    if (!probe) return
    const headers = parseHeadersJSON()
    if (impHeadersText.trim() && !headers) return
    setImportingSingle(true)
    try {
      const res = await api<RSSImportResponse>('/api/v1/rss/import', {
        method: 'POST',
        body: JSON.stringify({
          url: probe.feed_url || impUrl.trim(),
          name: impName.trim() || probe.title || impUrl.trim(),
          slug: impSlug.trim() || undefined,
          description: probe.description || '',
          site_url: probe.site_url || '',
          icon_url: probe.icon_url || '',
          level_used: probe.level_used || 'L0',
          full_text: impFullText,
          proxy_media: impProxy,
          poll_minutes: parseInt(impPoll, 10) || 0,
          headers,
          egress_profile: impProxyUrl.trim() ? `proxy:${impProxyUrl.trim()}` : '',
          initial_items: probe.preview_items || [],
          translation: impTrEnabled
            ? {
                enabled: true,
                translator_id: impTrEngine,
                target_lang: impTrLang,
                mode: impTrMode,
                translate_body: impTrScope === '1',
                translate_now: impTrNow,
                translate_limit: 10,
              }
            : { enabled: false },
        }),
      })
      setImpCreated(res)
      if (res.feed_urls?.rss) await copyText(res.feed_urls.rss, '导入成功，已复制新 RSS')
      else toast.success('导入成功')
      await onDataChanged()
    } catch (err) {
      toast.error((err as Error).message || '导入失败')
    } finally {
      setImportingSingle(false)
    }
  }

  const parseBatchList = async (contentOverride?: string) => {
    const content = (contentOverride ?? batchText).trim()
    if (!content) {
      toast.warning('请粘贴链接列表或上传 OPML 文件')
      return
    }
    setParsingBatch(true)
    setBatchResults(null)
    try {
      const res = await api<OPMLParseResponse>('/api/v1/rss/opml/parse', {
        method: 'POST',
        body: JSON.stringify({ content }),
      })
      setBatchParsed(res)
      const initial = new Set<string>()
      for (const f of res.feeds || []) {
        if (!f.self_loop && !f.already_exists) initial.add(f.url)
      }
      setSelectedBatchUrls(initial)
      toast.success(`解析到 ${res.total} 个订阅`)
    } catch (err) {
      toast.error((err as Error).message || '解析失败')
    } finally {
      setParsingBatch(false)
    }
  }

  const handleOpmlFileChange = (file: File | null) => {
    if (!file) return
    setOpmlFileInfo(`${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`)
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result || '')
      setBatchText(text)
      void parseBatchList(text)
    }
    reader.readAsText(file, 'utf-8')
  }

  const submitBatchImport = async () => {
    if (!batchParsed) return
    const selected: OPMLFeedEntry[] = batchParsed.feeds.filter(
      (f) => !f.self_loop && selectedBatchUrls.has(f.url),
    )
    if (!selected.length) {
      toast.warning('请至少勾选一个订阅')
      return
    }
    setImportingBatch(true)
    const agg = { imported: 0, skipped: 0, failed: 0, translation_queued: 0, results: [] as RSSBatchItemResult[] }
    const chunkSize = 100
    try {
      for (let i = 0; i < selected.length; i += chunkSize) {
        const chunk = selected.slice(i, i + chunkSize)
        setBatchProgress(`${Math.min(i + chunk.length, selected.length)} / ${selected.length}`)
        const res = await api<RSSBatchImportResponse>('/api/v1/rss/import/batch', {
          method: 'POST',
          body: JSON.stringify({
            feeds: chunk.map((f) => ({
              url: f.url,
              name: f.name,
              site_url: f.site_url,
              description: f.description,
              category: f.category,
            })),
            skip_existing: batchSkipDup,
            full_text: batchFullText,
            proxy_media: batchProxy,
            translation: batchTrEnabled
              ? {
                  enabled: true,
                  translator_id: batchTrEngine,
                  target_lang: batchTrLang,
                  mode: batchTrMode,
                  translate_body: batchTrScope === '1',
                  translate_now: true,
                }
              : { enabled: false },
          }),
        })
        agg.imported += res.imported || 0
        agg.skipped += res.skipped || 0
        agg.failed += res.failed || 0
        agg.translation_queued += res.translation_queued || 0
        agg.results.push(...(res.results || []))
      }
      setBatchResults(agg)
      toast.success(`批量导入完成：成功 ${agg.imported}，跳过 ${agg.skipped}`)
      await onDataChanged()
    } catch (err) {
      toast.error((err as Error).message || '批量导入失败')
    } finally {
      setImportingBatch(false)
      setBatchProgress('')
    }
  }

  const createNewsletter = async () => {
    if (!nlName.trim()) {
      toast.warning('请输入简报名称')
      return
    }
    setNlCreating(true)
    try {
      const res = await api<{ inbound_address: string; source: { id: string }; feed_urls: { rss: string } }>(
        '/api/v1/sources/newsletter',
        { method: 'POST', body: JSON.stringify({ name: nlName.trim() }) },
      )
      setNlCreated({ id: res.source.id, address: res.inbound_address, rss: res.feed_urls.rss })
      setNlName('')
      toast.success('已生成专属简报邮箱')
      await onDataChanged()
    } catch (err) {
      toast.error((err as Error).message || '创建失败')
    } finally {
      setNlCreating(false)
    }
  }

  const createPushChannel = async () => {
    if (!pushName.trim()) {
      toast.warning('请输入通道名称')
      return
    }
    setPushCreating(true)
    try {
      const res = await api<{ source: { id: string }; push_token: string; feed_urls: { rss: string } }>(
        '/api/v1/sources/push',
        { method: 'POST', body: JSON.stringify({ name: pushName.trim() }) },
      )
      setPushCreated({ id: res.source.id, token: res.push_token, rss: res.feed_urls.rss })
      setPushName('')
      toast.success('已创建推送通道')
      await onDataChanged()
    } catch (err) {
      toast.error((err as Error).message || '创建失败')
    } finally {
      setPushCreating(false)
    }
  }

  const importPreset = async (p: PresetItem) => {
    setPresetBusy(p.name)
    try {
      const res = await api<{ feed_urls?: { rss?: string } }>('/api/v1/sources', {
        method: 'POST',
        body: JSON.stringify({
          name: p.name,
          description: p.description || '',
          url: p.url,
          site_url: p.url,
          current_level: p.min_level || 'L0',
          full_text: Boolean(p.full_text),
          proxy_media: p.proxy_media !== false,
          recipe_yaml: p.recipe_yaml || '',
        }),
      })
      if (res.feed_urls?.rss) await copyText(res.feed_urls.rss, `已导入「${p.name}」并复制 RSS`)
      else toast.success(`已导入「${p.name}」`)
      await onDataChanged()
    } catch (err) {
      toast.error((err as Error).message || '导入失败')
    } finally {
      setPresetBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      {/* Compact Minimal Telemetry Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Panel className="col-span-2 flex items-center justify-between gap-4 p-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <StatusDot tone={errSrc > 0 ? 'err' : expiredSrc > 0 ? 'warn' : 'ok'} />
              <span>系统健康度</span>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight tabular-nums">{healthPct}%</span>
              <span className="truncate text-xs text-muted-foreground">
                {totalSrc === 0
                  ? '待添加订阅'
                  : errSrc > 0
                    ? `${errSrc} 异常`
                    : expiredSrc > 0
                      ? `${expiredSrc} 待重登`
                      : '全部正常'}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-3 text-[11px] text-faint">
              <span>正常 {healthySrc}</span>
              <span>待重登 {expiredSrc}</span>
              <span>异常 {errSrc}</span>
            </div>
          </div>
          {/* Mini 24h Spark Bars */}
          <div className="flex h-12 w-28 shrink-0 items-end gap-1" title={`24h 执行 ${stats?.fetches_last_24h ?? 0} 次`}>
            {buckets.slice(-12).map((b, idx) => {
              const total = b.ok + b.not_modified + b.error
              const pct = total > 0 ? Math.max(16, Math.round((total / maxBucket) * 100)) : 8
              const barColor =
                b.error > 0
                  ? 'bg-rose-500/80'
                  : total > 0
                    ? 'bg-foreground/75'
                    : 'bg-border-strong/60'
              return (
                <div
                  key={`${b.hour}-${idx}`}
                  title={`${b.hour} · 抓取 ${total} 次 · 新增 ${b.items_new} 篇`}
                  className={`flex-1 rounded-full transition-all ${barColor}`}
                  style={{ height: `${pct}%` }}
                />
              )
            })}
          </div>
        </Panel>

        <Panel className="p-4">
          <div className="text-xs text-muted-foreground">订阅源</div>
          <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{totalSrc}</div>
          <div className="mt-1 text-[11px] text-faint">合集 {stats?.virtual_feeds ?? 0}</div>
        </Panel>

        <Panel className="p-4">
          <div className="text-xs text-muted-foreground">已收录文章</div>
          <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{stats?.total_items ?? 0}</div>
          <div className="mt-1 text-[11px] text-faint">24h +{stats?.items_new_24h ?? 0}</div>
        </Panel>

        <Panel className="p-4">
          <div className="text-xs text-muted-foreground">省流命中</div>
          <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{cacheHitPct}%</div>
          <div className="mt-1 text-[11px] text-faint">304 零重复</div>
        </Panel>

        <Panel className="p-4">
          <div className="text-xs text-muted-foreground">内存 · 耗时</div>
          <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
            {(health?.go_alloc_mb ?? 0).toFixed(1)}
            <span className="ml-0.5 text-xs font-normal text-muted-foreground">MB</span>
          </div>
          <div className="mt-1 text-[11px] text-faint">
            {stats?.avg_latency_ms_24h ? `${Math.round(stats.avg_latency_ms_24h)} ms` : '—'}
          </div>
        </Panel>
      </div>

      {/* Unified Creation Workbench */}
      <Panel className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-full overflow-x-auto no-scrollbar py-0.5">
            <GlassTabs
              aria-label="创建方式"
              size="md"
              value={workbenchMode}
              onValueChange={onWorkbenchModeChange}
              options={[
                { value: 'discover', label: '网页转源' },
                { value: 'visual', label: '可视化' },
                { value: 'import', label: '导入 RSS' },
                { value: 'channels', label: '快捷通道' },
              ]}
            />
          </div>
          <Pill tone="neutral">
            {health?.worker?.llm_configured
              ? `AI · ${health.worker.llm_model || 'LLM'}`
              : '零 LLM 确定性引擎'}
          </Pill>
        </div>

        {/* ── Workbench 1: One-click URL to RSS ── */}
        {workbenchMode === 'discover' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void runDiscover().catch(() => {})
              }}
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <GlassInput
                size="md"
                value={discUrl}
                onValueChange={setDiscUrl}
                placeholder="粘贴任意网页、博客或资讯网址"
                clearLabel="清空"
                className="w-full sm:flex-1"
              />
              <GlassActionButton
                aria-label="识别预览"
                size="md"
                material="tinted"
                className={GLASS.primary}
                pendingLabel="识别中"
                successLabel="已识别"
                errorLabel="重试"
                resetAfter={1800}
                resetKey={discActionKey}
                onAction={() => runDiscover()}
              >
                识别预览
              </GlassActionButton>
            </form>

            {/* Quick examples & compact toggles */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-faint">示例</span>
                {DISCOVER_SAMPLES.map((s) => (
                  <button
                    key={s.url}
                    type="button"
                    onClick={() => {
                      setDiscActionKey((k) => k + 1)
                      void runDiscover(s.url).catch(() => {})
                    }}
                    className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Switch size="sm" label="抓取全文" checked={discFullText} onChange={setDiscFullText} />
                <Switch size="sm" label="图片中转" checked={discProxy} onChange={setDiscProxy} />
              </div>
            </div>

            <details className="rounded-xl border border-border bg-background/60 px-3.5 py-2.5">
              <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground hover:text-foreground">
                高级选项（提取提示词 / 强制解析网页）
              </summary>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                <GlassInput
                  size="sm"
                  value={discHint}
                  onValueChange={setDiscHint}
                  placeholder="可选：说明想提取的内容（如仅保留原创文章）"
                  className="w-full sm:flex-1"
                />
                <Switch size="sm" label="忽略原生 RSS" checked={discForceAI} onChange={setDiscForceAI} />
              </div>
            </details>

            {/* Discovery Result */}
            {discRes && (
              <div className="space-y-4 rounded-2xl border border-border bg-background/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill tone="neutral">{discRes.level_used || 'L0'}</Pill>
                    {discRes.strategy && <Pill tone="neutral">{discRes.strategy}</Pill>}
                    <Pill tone={discRes.used_ai ? 'accent' : 'ok'}>
                      {discRes.used_ai ? 'AI 规则' : '零成本解析'}
                    </Pill>
                    {discRes.validation_notes?.[0] && (
                      <span className="text-xs text-muted-foreground">{discRes.validation_notes[0]}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <GlassButton
                      size="md"
                      material="tinted"
                      className={GLASS.subtle}
                      icon={<AppIcon icon={Cursor02Icon} />}
                      onClick={() => onOpenVisual(discRes.site_url || discUrl)}
                    >
                      可视化微调
                    </GlassButton>
                    <GlassButton
                      size="md"
                      material="tinted"
                      className={GLASS.accent}
                      disabled={savingDisc}
                      onClick={saveDiscovered}
                    >
                      {savingDisc ? '保存中…' : '订阅并复制 RSS'}
                    </GlassButton>
                  </div>
                </div>

                {discRes.error && (
                  <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                    {discRes.error}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">订阅名称</label>
                    <GlassInput
                      size="lg"
                      value={saveName}
                      onValueChange={setSaveName}
                      placeholder="输入订阅名称"
                      className="w-full"
                    />
                  </div>
                  <GlassSelect
                    label="刷新频率"
                    value={savePoll}
                    onValueChange={(v) => v && setSavePoll(v)}
                    options={[...POLL_OPTIONS]}
                    className="w-full"
                  />
                </div>

                {discRes.preview_items && discRes.preview_items.length > 0 && (
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {discRes.preview_items.slice(0, 8).map((it, idx) => (
                      <PreviewCard key={`${it.canonical_url}-${idx}`} item={it} />
                    ))}
                  </div>
                )}

                {saveRecipe && (
                  <details className="rounded-xl border border-border bg-surface px-3.5 py-2.5">
                    <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground">
                      查看 / 编辑提取规则 YAML
                    </summary>
                    <textarea
                      value={saveRecipe}
                      onChange={(e) => setSaveRecipe(e.target.value)}
                      rows={8}
                      spellCheck={false}
                      className="plain-textarea mt-2.5 font-mono text-xs"
                    />
                  </details>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Workbench 2: Visual Custom Subscription Entry ── */}
        {workbenchMode === 'visual' && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">
              输入网址打开安全画布，直接点选标题、摘要、图片与日期，实时生成标准 RSS。
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!visUrl.trim()) {
                  toast.warning('请输入目标网址')
                  return
                }
                onOpenVisual(visUrl.trim())
              }}
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <GlassInput
                size="md"
                value={visUrl}
                onValueChange={setVisUrl}
                placeholder="输入任意网页链接，打开可视化选取画布"
                clearLabel="清空"
                className="w-full sm:flex-1"
              />
              <GlassButton
                type="submit"
                size="md"
                material="tinted"
                className={GLASS.primary}
                icon={<AppIcon icon={Cursor02Icon} />}
              >
                打开画布
              </GlassButton>
            </form>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-faint">试试</span>
              {VISUAL_SAMPLES.map((s) => (
                <button
                  key={s.url}
                  type="button"
                  onClick={() => {
                    setVisUrl(s.url)
                    onOpenVisual(s.url)
                  }}
                  className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Workbench 3: Import External RSS / OPML ── */}
        {workbenchMode === 'import' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <GlassTabs
                aria-label="导入方式"
                size="sm"
                value={impSubMode}
                onValueChange={setImpSubMode}
                options={[
                  { value: 'single', label: '单条链接' },
                  { value: 'batch', label: '批量 / OPML' },
                ]}
              />
              <span className="text-xs text-muted-foreground">导入外部 RSS 并叠加翻译、全文抓取与图片中转</span>
            </div>

            {impSubMode === 'single' && (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    void runRssProbe()
                  }}
                  className="flex flex-col gap-2 sm:flex-row sm:items-center"
                >
                  <GlassInput
                    size="md"
                    value={impUrl}
                    onValueChange={setImpUrl}
                    placeholder="粘贴 RSS / Atom / JSON Feed 链接"
                    clearLabel="清空"
                    className="w-full sm:flex-1"
                  />
                  <GlassButton
                    type="submit"
                    size="md"
                    material="tinted"
                    className={GLASS.primary}
                    disabled={probing}
                  >
                    {probing ? '解析中…' : '解析预览'}
                  </GlassButton>
                </form>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-faint">示例</span>
                  {RSS_SAMPLES.map((s) => (
                    <button
                      key={s.url}
                      type="button"
                      onClick={() => void runRssProbe(s.url)}
                      className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground hover:border-border-strong hover:text-foreground"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <details className="rounded-xl border border-border bg-background/60 px-3.5 py-2.5">
                  <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground hover:text-foreground">
                    代理与自定义请求头（可选）
                  </summary>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <GlassInput
                      size="sm"
                      value={impProxyUrl}
                      onValueChange={setImpProxyUrl}
                      placeholder="代理地址，如 socks5://127.0.0.1:1080"
                      className="w-full"
                    />
                    <GlassInput
                      size="sm"
                      value={impHeadersText}
                      onValueChange={setImpHeadersText}
                      placeholder='请求头 JSON，如 {"Authorization":"Bearer ..."}'
                      className="w-full"
                    />
                  </div>
                </details>

                {probe && (
                  <div className="space-y-4 rounded-2xl border border-border bg-background/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Pill tone="accent">
                          {(probe.feed_type || 'rss').toUpperCase()}
                          {probe.feed_version ? ` ${probe.feed_version}` : ''}
                        </Pill>
                        <Pill tone="neutral">{probe.level_used || 'L0'}</Pill>
                        <Pill tone="ok">
                          {probe.item_count || 0} 条 · {probe.latency_ms || 0}ms
                        </Pill>
                        {probe.existing_source && (
                          <button
                            type="button"
                            onClick={() => copyText(probe.existing_source!.rss_url, '已复制已有 RSS')}
                            className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
                          >
                            已存在 · 复制链接
                          </button>
                        )}
                      </div>
                      <GlassButton
                        size="sm"
                        material="tinted"
                        className={GLASS.subtle}
                        onClick={() => {
                          setProbe(null)
                          setImpCreated(null)
                        }}
                      >
                        清空重选
                      </GlassButton>
                    </div>

                    {probe.discovered_feeds && probe.discovered_feeds.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-muted-foreground">发现多个源：</span>
                        {probe.discovered_feeds.map((c) => (
                          <button
                            key={c.url}
                            type="button"
                            onClick={() => void runRssProbe(c.url)}
                            className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-foreground hover:border-border-strong"
                          >
                            {c.title || c.url}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-foreground">订阅名称</label>
                        <GlassInput size="lg" value={impName} onValueChange={setImpName} className="w-full" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-foreground">自定义路径 (Slug)</label>
                        <GlassInput
                          size="lg"
                          value={impSlug}
                          onValueChange={setImpSlug}
                          placeholder="自动生成"
                          className="w-full"
                        />
                      </div>
                      <GlassSelect
                        label="刷新频率"
                        value={impPoll}
                        onValueChange={(v) => v && setImpPoll(v)}
                        options={[...POLL_OPTIONS]}
                        className="w-full"
                      />
                    </div>
                    <div className="text-[11px] font-mono text-muted-foreground">
                      新地址：{baseUrl}/feeds/{impSlug.trim() || probe.suggested_slug || 'feed'}.xml
                    </div>

                    {/* Processing Pipeline */}
                    <div className="space-y-3 rounded-xl border border-border bg-surface p-3.5">
                      <div className="flex flex-wrap items-center gap-5">
                        <Switch size="sm" label="启用翻译" checked={impTrEnabled} onChange={setImpTrEnabled} />
                        <Switch size="sm" label="抓取全文" checked={impFullText} onChange={setImpFullText} />
                        <Switch size="sm" label="图片中转" checked={impProxy} onChange={setImpProxy} />
                      </div>

                      {impTrEnabled && (
                        <div className="space-y-3 border-t border-border pt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <GlassTabs
                              aria-label="导入翻译方式"
                              size="sm"
                              value={impTrMode}
                              onValueChange={setImpTrMode}
                              options={[
                                { value: 'bilingual', label: '双语对照' },
                                { value: 'translated_only', label: '仅译文' },
                              ]}
                            />
                            <Switch size="sm" label="导入后立即翻译" checked={impTrNow} onChange={setImpTrNow} />
                          </div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <GlassSelect
                              label="目标语言"
                              value={impTrLang}
                              onValueChange={(v) => v && setImpTrLang(v)}
                              options={[...LANG_OPTIONS]}
                              className="w-full"
                            />
                            <GlassSelect
                              label="翻译引擎"
                              value={impTrEngine}
                              onValueChange={(v) => setImpTrEngine(v ?? '')}
                              options={engineOptions}
                              className="w-full"
                            />
                            <GlassSelect
                              label="翻译范围"
                              value={impTrScope}
                              onValueChange={(v) => v && setImpTrScope(v)}
                              options={[...SCOPE_OPTIONS]}
                              className="w-full"
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span>
                              {translators.length > 0
                                ? `已就绪 ${translators.length} 个翻译引擎`
                                : '尚未配置翻译引擎'}
                            </span>
                            <div className="flex items-center gap-2">
                              {translators.length === 0 && (
                                <GlassButton
                                  size="sm"
                                  material="tinted"
                                  className={GLASS.subtle}
                                  onClick={quickEnableGoogleTranslator}
                                >
                                  一键启用 Google 免密
                                </GlassButton>
                              )}
                              <button
                                type="button"
                                onClick={() => onNavigate('translate')}
                                className="text-ring hover:underline"
                              >
                                管理引擎
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end">
                      <GlassButton
                        size="md"
                        material="tinted"
                        className={GLASS.accent}
                        disabled={importingSingle}
                        onClick={confirmSingleImport}
                      >
                        {importingSingle ? '导入中…' : '导入并生成新 RSS'}
                      </GlassButton>
                    </div>

                    {probe.preview_items && probe.preview_items.length > 0 && (
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        {probe.preview_items.slice(0, 8).map((it, idx) => (
                          <PreviewCard key={`${it.canonical_url}-${idx}`} item={it} />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {impCreated && (
                  <div className="space-y-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">{impCreated.source.name}</span>
                        <Pill tone="ok">导入 {impCreated.items_imported} 篇</Pill>
                        {impCreated.translation_result?.translated ? (
                          <Pill tone="accent">已翻译 {impCreated.translation_result.translated} 篇</Pill>
                        ) : null}
                        {impCreated.translation_error && (
                          <Pill tone="warn">{impCreated.translation_error}</Pill>
                        )}
                      </div>
                      <GlassButtonGroup aria-label="导入后操作" size="sm" className={GLASS.group}>
                        <GlassButtonGroupItem onClick={() => onOpenReaderById(impCreated.source.id)}>
                          <AppIcon icon={BookOpen01Icon} /> 阅读
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem onClick={() => onNavigate('translate')}>翻译</GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem onClick={() => onNavigate('sources')}>管理</GlassButtonGroupItem>
                      </GlassButtonGroup>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <GlassButton
                        size="sm"
                        material="tinted"
                        className={GLASS.primary}
                        icon={<AppIcon icon={Copy01Icon} />}
                        onClick={() => copyText(impCreated.feed_urls.rss, '已复制 RSS 2.0')}
                      >
                        RSS 2.0
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        material="tinted"
                        className={GLASS.subtle}
                        onClick={() => copyText(impCreated.feed_urls.atom, '已复制 Atom')}
                      >
                        Atom
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        material="tinted"
                        className={GLASS.subtle}
                        onClick={() => copyText(impCreated.feed_urls.json, '已复制 JSON Feed')}
                      >
                        JSON
                      </GlassButton>
                      <a
                        href={impCreated.feed_urls.rss}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-ring hover:underline"
                      >
                        查看 XML <AppIcon icon={ArrowUpRight01Icon} className="size-3.5" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}

            {impSubMode === 'batch' && (
              <div className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".opml,.xml,.txt"
                  className="hidden"
                  onChange={(e) => handleOpmlFileChange(e.target.files?.[0] || null)}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <GlassButton
                    size="md"
                    material="tinted"
                    className={GLASS.subtle}
                    icon={<AppIcon icon={Upload01Icon} />}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    上传 OPML
                  </GlassButton>
                  <GlassButton
                    size="md"
                    material="tinted"
                    className={GLASS.primary}
                    disabled={parsingBatch}
                    onClick={() => void parseBatchList()}
                  >
                    {parsingBatch ? '解析中…' : '解析列表'}
                  </GlassButton>
                  <GlassButton
                    size="md"
                    material="tinted"
                    className={GLASS.subtle}
                    onClick={() => {
                      setBatchText('')
                      setOpmlFileInfo('')
                      setBatchParsed(null)
                      setBatchResults(null)
                    }}
                  >
                    清空
                  </GlassButton>
                  {opmlFileInfo && <span className="text-xs text-muted-foreground">{opmlFileInfo}</span>}
                </div>

                <textarea
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                  rows={5}
                  className="plain-textarea font-mono text-xs"
                  placeholder={'粘贴 OPML XML，或每行一个链接（支持「名称 | 链接」）'}
                />

                {batchParsed && (
                  <div className="space-y-4 rounded-2xl border border-border bg-background/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Pill tone="neutral">{batchParsed.format === 'opml' ? 'OPML' : '文本列表'}</Pill>
                        <Pill tone="ok">共 {batchParsed.total} 个</Pill>
                        {batchParsed.existing_count > 0 && (
                          <Pill tone="warn">已有 {batchParsed.existing_count}</Pill>
                        )}
                      </div>
                      <GlassButtonGroup aria-label="勾选控制" size="sm" className={GLASS.group}>
                        <GlassButtonGroupItem
                          onClick={() =>
                            setSelectedBatchUrls(
                              new Set(
                                batchParsed.feeds
                                  .filter((f) => !f.self_loop && !f.already_exists)
                                  .map((f) => f.url),
                              ),
                            )
                          }
                        >
                          仅未导入
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem
                          onClick={() =>
                            setSelectedBatchUrls(
                              new Set(batchParsed.feeds.filter((f) => !f.self_loop).map((f) => f.url)),
                            )
                          }
                        >
                          全选
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem onClick={() => setSelectedBatchUrls(new Set())}>
                          清空
                        </GlassButtonGroupItem>
                      </GlassButtonGroup>
                    </div>

                    <div className="max-h-64 space-y-1.5 overflow-y-auto thin-scroll pr-1">
                      {batchParsed.feeds.map((f) => {
                        const checked = selectedBatchUrls.has(f.url)
                        return (
                          <div
                            key={f.url}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Checkbox
                                size="sm"
                                label=""
                                disabled={Boolean(f.self_loop)}
                                checked={checked}
                                onChange={(next) => {
                                  setSelectedBatchUrls((prev) => {
                                    const copy = new Set(prev)
                                    if (next) copy.add(f.url)
                                    else copy.delete(f.url)
                                    return copy
                                  })
                                }}
                              />
                              <div className="min-w-0">
                                <div className="truncate font-medium text-foreground">{f.name || f.url}</div>
                                <div className="truncate font-mono text-[11px] text-faint">{f.url}</div>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {f.category && <Pill>{f.category}</Pill>}
                              {f.self_loop && <Pill tone="err">自身循环</Pill>}
                              {f.already_exists && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    f.existing_rss_url && copyText(f.existing_rss_url, '已复制已有 RSS')
                                  }
                                  className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                                >
                                  已存在
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    <div className="space-y-3 rounded-xl border border-border bg-surface p-3.5">
                      <div className="flex flex-wrap items-center gap-5">
                        <Switch size="sm" label="跳过已存在" checked={batchSkipDup} onChange={setBatchSkipDup} />
                        <Switch size="sm" label="启用翻译" checked={batchTrEnabled} onChange={setBatchTrEnabled} />
                        <Switch size="sm" label="抓取全文" checked={batchFullText} onChange={setBatchFullText} />
                        <Switch size="sm" label="图片中转" checked={batchProxy} onChange={setBatchProxy} />
                      </div>
                      {batchTrEnabled && (
                        <div className="space-y-3 border-t border-border pt-3">
                          <GlassTabs
                            aria-label="批量翻译模式"
                            size="sm"
                            value={batchTrMode}
                            onValueChange={setBatchTrMode}
                            options={[
                              { value: 'bilingual', label: '双语对照' },
                              { value: 'translated_only', label: '仅译文' },
                            ]}
                          />
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <GlassSelect
                              label="目标语言"
                              value={batchTrLang}
                              onValueChange={(v) => v && setBatchTrLang(v)}
                              options={[...LANG_OPTIONS]}
                              className="w-full"
                            />
                            <GlassSelect
                              label="翻译引擎"
                              value={batchTrEngine}
                              onValueChange={(v) => setBatchTrEngine(v ?? '')}
                              options={engineOptions}
                              className="w-full"
                            />
                            <GlassSelect
                              label="翻译范围"
                              value={batchTrScope}
                              onValueChange={(v) => v && setBatchTrScope(v)}
                              options={[...SCOPE_OPTIONS]}
                              className="w-full"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end">
                      <GlassButton
                        size="md"
                        material="tinted"
                        className={GLASS.accent}
                        disabled={importingBatch || selectedBatchUrls.size === 0}
                        onClick={submitBatchImport}
                      >
                        {importingBatch
                          ? `导入中 ${batchProgress}`
                          : `批量导入 (${selectedBatchUrls.size})`}
                      </GlassButton>
                    </div>
                  </div>
                )}

                {batchResults && (
                  <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Pill tone="ok">成功 {batchResults.imported}</Pill>
                        <Pill tone="neutral">跳过 {batchResults.skipped}</Pill>
                        {batchResults.failed > 0 && <Pill tone="err">失败 {batchResults.failed}</Pill>}
                        {batchResults.translation_queued > 0 && (
                          <Pill tone="accent">已排队翻译 {batchResults.translation_queued}</Pill>
                        )}
                      </div>
                      <GlassButton
                        size="sm"
                        material="tinted"
                        className={GLASS.subtle}
                        icon={<AppIcon icon={Download01Icon} />}
                        onClick={() => void downloadOPML()}
                      >
                        导出全部 OPML
                      </GlassButton>
                    </div>
                    <div className="max-h-56 space-y-1.5 overflow-y-auto thin-scroll">
                      {batchResults.results.map((r, i) => (
                        <div
                          key={`${r.url}-${i}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/60 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-medium">{r.name || r.url}</span>
                            {r.error && <span className="ml-2 text-rose-600 dark:text-rose-400">{r.error}</span>}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <Pill tone={r.status === 'imported' ? 'ok' : r.status === 'error' ? 'err' : 'neutral'}>
                              {r.status === 'imported' ? '成功' : r.status === 'error' ? '失败' : '跳过'}
                            </Pill>
                            {r.feed_urls?.rss && (
                              <button
                                type="button"
                                onClick={() => copyText(r.feed_urls!.rss!, '已复制新 RSS')}
                                className="text-ring hover:underline"
                              >
                                复制
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Workbench 4: Newsletter / Push / Presets ── */}
        {workbenchMode === 'channels' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Newsletter */}
            <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-border bg-background/60 p-4">
              <div className="space-y-3">
                <PanelHeader
                  title="邮件简报转 RSS"
                  subtitle="生成专属收信邮箱，自动转为订阅源"
                  action={<AppIcon icon={Mail01Icon} className="size-4 text-muted-foreground" />}
                />
                <GlassInput
                  size="md"
                  value={nlName}
                  onValueChange={setNlName}
                  placeholder="简报名称，如 Ben's Bites"
                  className="w-full"
                />
              </div>
              <div className="space-y-2">
                <GlassButton
                  aria-label="生成邮箱"
                  size="md"
                  material="tinted"
                  className={`w-full ${GLASS.primary}`}
                  disabled={nlCreating}
                  onClick={createNewsletter}
                >
                  {nlCreating ? '生成中…' : '生成邮箱'}
                </GlassButton>
                {nlCreated && (
                  <div className="space-y-2 rounded-xl border border-border bg-surface p-3 text-xs">
                    <div className="truncate font-mono text-foreground">{nlCreated.address}</div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => copyText(nlCreated.address, '已复制邮箱')}
                        className="text-ring hover:underline"
                      >
                        复制邮箱
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(nlCreated.rss, '已复制 RSS')}
                        className="text-ring hover:underline"
                      >
                        复制 RSS
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api(`/api/v1/sources/${nlCreated.id}/test-email`, { method: 'POST', body: '{}' })
                            toast.success('已写入测试邮件')
                            await onDataChanged()
                          } catch (err) {
                            toast.error((err as Error).message || '测试失败')
                          }
                        }}
                        className="text-ring hover:underline"
                      >
                        发测试邮件
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Push Ingest */}
            <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-border bg-background/60 p-4">
              <div className="space-y-3">
                <PanelHeader
                  title="推送通道"
                  subtitle="供浏览器伴侣或 Webhook 推送条目"
                  action={<AppIcon icon={Share08Icon} className="size-4 text-muted-foreground" />}
                />
                <GlassInput
                  size="md"
                  value={pushName}
                  onValueChange={setPushName}
                  placeholder="通道名称，如 稍后阅读"
                  className="w-full"
                />
              </div>
              <div className="space-y-2">
                <GlassButton
                  aria-label="创建通道"
                  size="md"
                  material="tinted"
                  className={`w-full ${GLASS.primary}`}
                  disabled={pushCreating}
                  onClick={createPushChannel}
                >
                  {pushCreating ? '创建中…' : '创建通道'}
                </GlassButton>
                {pushCreated && (
                  <div className="space-y-1.5 rounded-xl border border-border bg-surface p-3 text-xs">
                    <div className="truncate font-mono">ID: {pushCreated.id}</div>
                    <div className="truncate font-mono text-muted-foreground">Token: {pushCreated.token}</div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => copyText(pushCreated.id, '已复制 Source ID')}
                        className="text-ring hover:underline"
                      >
                        复制 ID
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(pushCreated.token, '已复制 Token')}
                        className="text-ring hover:underline"
                      >
                        复制 Token
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(pushCreated.rss, '已复制 RSS')}
                        className="text-ring hover:underline"
                      >
                        复制 RSS
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Curated Presets */}
            <div className="space-y-3 rounded-2xl border border-border bg-background/60 p-4">
              <PanelHeader
                title="精选预设"
                subtitle="一键导入内置优质源"
                action={<AppIcon icon={SparklesIcon} className="size-4 text-muted-foreground" />}
              />
              <div className="space-y-2">
                {presets.slice(0, 4).map((p) => (
                  <div
                    key={p.name}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-foreground">{p.name}</div>
                      {p.description && (
                        <div className="truncate text-[11px] text-muted-foreground">{p.description}</div>
                      )}
                    </div>
                    <GlassButton
                      size="sm"
                      material="tinted"
                      className={GLASS.subtle}
                      disabled={presetBusy === p.name}
                      onClick={() => void importPreset(p)}
                    >
                      {presetBusy === p.name ? '导入中' : '导入'}
                    </GlassButton>
                  </div>
                ))}
                {presets.length === 0 && (
                  <div className="py-6 text-center text-xs text-muted-foreground">暂无预设</div>
                )}
              </div>
            </div>
          </div>
        )}
      </Panel>
    </div>
  )
}
