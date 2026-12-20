import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GlassActionButton, GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  BookOpen01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  CpuIcon,
  Cursor02Icon,
  DashboardSquare01Icon,
  Download01Icon,
  EyeIcon,
  File01Icon,
  FlashIcon,
  Link01Icon,
  Mail01Icon,
  PlusSignIcon,
  RssIcon,
  Share08Icon,
  SparklesIcon,
  Upload01Icon,
  type IconType,
} from '@/components/Icons'
import {
  BarChart,
  Chip,
  Collapse,
  CopyField,
  Disclosure,
  EmptyState,
  FieldRow,
  GLASS,
  IconButton,
  InlineAlert,
  PageHeader,
  Panel,
  Pill,
  PreviewCard,
  QuietButton,
  Ring,
  SectionLabel,
  SelectField,
  SettingToggleRow,
  ShareBar,
  Sparkline,
  StatTile,
  StatusDot,
  TextInput,
  type BarDatum,
  type Tone,
} from '@/components/ui'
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
  StatsResponse,
  TabId,
  Translator,
} from '@/lib/types'

/* ── Small local building blocks ─────────────────────────────────────────── */

/** Sample URL chips ("示例 · A · B · C"). */
function SampleChips({
  label,
  samples,
  onPick,
}: {
  label: string
  samples: { label: string; url: string }[]
  onPick: (url: string) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-0.5 text-[11px] font-medium text-faint">{label}</span>
      {samples.map((s) => (
        <Chip key={s.url} onClick={() => onPick(s.url)} title={s.url}>
          {s.label}
        </Chip>
      ))}
    </div>
  )
}

/** A switch inside a SettingToggleRow (label lives in the row). */
function RowSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return <Switch size="sm" label="" checked={checked} onChange={onChange} />
}

/** One of the three quick-channel cards. */
function ChannelCard({
  icon,
  title,
  subtitle,
  children,
  className = '',
}: {
  icon: IconType
  title: string
  subtitle: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`surface-inset flex min-w-0 flex-col gap-4 rounded-[16px] p-4 ${className}`}>
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-surface/80 text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)] [&_svg]:size-4">
          <AppIcon icon={icon} />
        </span>
        <div className="min-w-0">
          <div className="truncate text-[14px] leading-5 font-semibold text-foreground">{title}</div>
          <div className="truncate text-xs text-muted-foreground">{subtitle}</div>
        </div>
      </div>
      {children}
    </div>
  )
}

const VISUAL_STEPS: { icon: IconType; title: string; desc: string }[] = [
  { icon: Cursor02Icon, title: '点选', desc: '在安全画布中点选标题、摘要、图片与日期' },
  { icon: EyeIcon, title: '预览', desc: '实时查看提取出的条目，随时微调字段' },
  { icon: RssIcon, title: '生成', desc: '保存为标准 RSS / Atom / JSON 订阅' },
]

const WORKBENCH_SUBTITLE: Record<string, string> = {
  discover: '粘贴网址，自动识别列表并生成 RSS',
  visual: '在安全画布中点选元素，生成自定义订阅',
  import: '导入外部 RSS / OPML，叠加翻译、全文与图片中转',
  channels: '邮件简报、推送通道与精选预设',
}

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
  { label: 'TG · @durov', url: 'https://t.me/s/durov' },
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

  // --- Presentation-only derived values ---
  const llmOn = Boolean(health?.worker?.llm_configured)
  const attentionSrc = errSrc + expiredSrc
  const healthTone: Tone = totalSrc === 0 ? 'neutral' : errSrc > 0 ? 'err' : expiredSrc > 0 ? 'warn' : 'ok'
  const ringTone: Tone = healthPct >= 90 ? 'ok' : healthPct >= 60 ? 'warn' : 'err'
  const healthPhrase =
    totalSrc === 0
      ? '待添加订阅'
      : errSrc > 0
        ? `${errSrc} 个源异常`
        : expiredSrc > 0
          ? `${expiredSrc} 个源待重登`
          : '全部正常'
  const chartData: BarDatum[] = buckets.map((b) => ({
    label: b.hour,
    note: `新增 ${b.items_new} 篇`,
    segments: [
      { name: '成功', value: b.ok, color: 'var(--chart-ok)' },
      { name: '304 缓存', value: b.not_modified, color: 'var(--chart-cache)' },
      { name: '错误', value: b.error, color: 'var(--chart-err)' },
    ],
  }))
  const totals24 = buckets.reduce(
    (a, b) => ({ ok: a.ok + b.ok, nm: a.nm + b.not_modified, err: a.err + b.error }),
    { ok: 0, nm: 0, err: 0 },
  )
  const memMB = Math.round((health?.go_alloc_mb ?? 0) * 10) / 10
  const hasItemTrend = buckets.filter((b) => b.items_new > 0).length >= 2
  const selectableBatch = batchParsed ? batchParsed.feeds.filter((f) => !f.self_loop).length : 0

  const translatorStatus = (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <StatusDot tone={translators.length > 0 ? 'ok' : 'warn'} />
        {translators.length > 0 ? `已就绪 ${translators.length} 个翻译引擎` : '尚未配置翻译引擎'}
      </span>
      <div className="flex items-center gap-1.5">
        {translators.length === 0 && (
          <QuietButton size="xs" onClick={quickEnableGoogleTranslator}>
            一键启用 Google 免密
          </QuietButton>
        )}
        <QuietButton size="xs" variant="ghost" className="text-accent" onClick={() => onNavigate('translate')}>
          管理引擎
        </QuietButton>
      </div>
    </div>
  )

  const createdCard = impCreated ? (
    <div className="anim-rise space-y-4 rounded-[16px] border border-emerald-500/20 bg-emerald-500/[0.06] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="anim-pop flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-ok [&_svg]:size-[18px]">
            <AppIcon icon={CheckmarkCircle02Icon} />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[14px] font-semibold text-foreground">{impCreated.source.name}</div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Pill tone="ok">导入 {impCreated.items_imported} 篇</Pill>
              {impCreated.translation_result?.translated ? (
                <Pill tone="accent">已翻译 {impCreated.translation_result.translated} 篇</Pill>
              ) : null}
              {impCreated.translation_error && <Pill tone="warn">{impCreated.translation_error}</Pill>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <QuietButton size="xs" onClick={() => onOpenReaderById(impCreated.source.id)}>
            <AppIcon icon={BookOpen01Icon} /> 阅读
          </QuietButton>
          <QuietButton size="xs" variant="ghost" onClick={() => onNavigate('translate')}>
            翻译
          </QuietButton>
          <QuietButton size="xs" variant="ghost" onClick={() => onNavigate('sources')}>
            管理
          </QuietButton>
        </div>
      </div>
      <div className="grid gap-2.5">
        <CopyField label="RSS 2.0" value={impCreated.feed_urls.rss} copyLabel="已复制 RSS 2.0" />
        <div className="grid gap-2.5 sm:grid-cols-2">
          <CopyField label="Atom" value={impCreated.feed_urls.atom} copyLabel="已复制 Atom" />
          <CopyField label="JSON Feed" value={impCreated.feed_urls.json} copyLabel="已复制 JSON Feed" />
        </div>
      </div>
      <a
        href={impCreated.feed_urls.rss}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
      >
        查看 XML <AppIcon icon={ArrowUpRight01Icon} className="size-3.5" />
      </a>
    </div>
  ) : null

  return (
    <div className="space-y-5">
      <PageHeaderBlock
        llmOn={llmOn}
        model={health?.worker?.llm_model}
        onManage={() => onNavigate('sources')}
      />

      {/* ═════════════ 运行态势 ═════════════ */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatTile
          i={0}
          label="订阅源"
          icon={<AppIcon icon={RssIcon} />}
          tone={healthTone === 'neutral' ? undefined : healthTone}
          value={totalSrc}
          hint={`合集 ${stats?.virtual_feeds ?? 0} · 健康 ${healthPct}%`}
          onClick={() => onNavigate('sources')}
        />
        <StatTile
          i={1}
          label="已收录文章"
          icon={<AppIcon icon={File01Icon} />}
          value={stats?.total_items ?? 0}
          hint={
            <>
              <span className="font-medium text-ok">+{stats?.items_new_24h ?? 0}</span> 近 24 小时
            </>
          }
          visual={
            hasItemTrend ? (
              <Sparkline
                data={buckets.map((b) => b.items_new)}
                tone="ok"
                width={64}
                height={28}
                className="hidden sm:block"
              />
            ) : undefined
          }
          onClick={() => onNavigate('search')}
        />
        <StatTile
          i={2}
          label="省流命中"
          icon={<AppIcon icon={FlashIcon} />}
          value={cacheHitPct}
          unit="%"
          hint="304 零重复"
          visual={<Ring value={cacheHitPct} size={40} stroke={5} tone="accent" />}
        />
        <StatTile
          i={3}
          label="内存 · 延迟"
          icon={<AppIcon icon={CpuIcon} />}
          value={memMB}
          format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
          unit="MB"
          hint={stats?.avg_latency_ms_24h ? `平均延迟 ${Math.round(stats.avg_latency_ms_24h)} ms` : '平均延迟 —'}
        />
      </div>

      <Panel padding="none" i={4} className="flex min-w-0 flex-col">
        <div className="hairline-b flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-[14px] leading-5 font-semibold tracking-[-0.01em] text-foreground">运行态势</h2>
            <p className="truncate text-xs text-muted-foreground tabular">
              近 24 小时 · 抓取 {stats?.fetches_last_24h ?? 0} 次 · 新增 {stats?.items_new_24h ?? 0} 篇
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Pill tone="neutral" className="tabular">成功 {totals24.ok}</Pill>
            <Pill tone="neutral" className="tabular">304 {totals24.nm}</Pill>
            {totals24.err > 0 && (
              <Pill tone="err" className="tabular">
                错误 {totals24.err}
              </Pill>
            )}
          </div>
        </div>
        <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-6">
          <div className="min-w-0">
            <BarChart data={chartData} height={132} />
          </div>

          <div className="min-w-0 border-t border-border pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <div className="flex items-center gap-4">
              <Ring value={healthPct} size={84} stroke={7} tone={ringTone}>
                <span className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">
                  {healthPct}
                  <span className="text-[11px] font-medium text-muted-foreground">%</span>
                </span>
              </Ring>
              <div className="min-w-0">
                <div className="text-xs font-medium text-muted-foreground">订阅健康度</div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[15px] font-semibold text-foreground">
                  <StatusDot tone={healthTone} pulse={healthTone === 'ok'} />
                  <span className="truncate">{healthPhrase}</span>
                </div>
                {attentionSrc > 0 ? (
                  <QuietButton
                    size="xs"
                    variant="ghost"
                    className="mt-1.5 -ml-2.5 text-accent"
                    onClick={() => onNavigate('sources')}
                  >
                    查看待处理 <AppIcon icon={ArrowRight01Icon} />
                  </QuietButton>
                ) : (
                  <div className="mt-1 text-[11px] text-faint">共 {totalSrc} 个订阅源</div>
                )}
              </div>
            </div>
            <ShareBar
              className="mt-5"
              height={8}
              segments={[
                { value: healthySrc, tone: 'ok', label: '正常' },
                { value: expiredSrc, tone: 'warn', label: '待重登' },
                { value: errSrc, tone: 'err', label: '异常' },
              ]}
            />
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(
                [
                  { label: '正常', value: healthySrc, tone: 'ok' },
                  { label: '待重登', value: expiredSrc, tone: 'warn' },
                  { label: '异常', value: errSrc, tone: 'err' },
                ] as const
              ).map((l) => (
                <div key={l.label} className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <StatusDot tone={l.tone} />
                    {l.label}
                  </div>
                  <div className="mt-0.5 text-[15px] font-semibold text-foreground tabular">{l.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Panel>

      {/* ═════════════ 新建订阅 workbench ═════════════ */}
      <Panel padding="none" i={5} className="flex min-w-0 flex-col">
        <div className="hairline-b flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-muted text-muted-foreground [&_svg]:size-4">
              <AppIcon icon={PlusSignIcon} />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-[14px] leading-5 font-semibold tracking-[-0.01em] text-foreground">新建订阅</h2>
              <p key={workbenchMode} className="anim-fade truncate text-xs text-muted-foreground">
                {WORKBENCH_SUBTITLE[workbenchMode]}
              </p>
            </div>
          </div>
          <div className="max-w-full min-w-0 overflow-x-auto no-scrollbar">
            <GlassTabs
              aria-label="创建方式"
              size="sm"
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
        </div>

        <div key={workbenchMode} className="anim-rise p-4 sm:p-5">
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
                <TextInput
                  size="lg"
                  value={discUrl}
                  onValueChange={setDiscUrl}
                  start={<AppIcon icon={Link01Icon} />}
                  placeholder="粘贴任意网页、博客或资讯网址"
                  wrapperClassName="w-full sm:flex-1"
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

              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <SampleChips
                  label="示例"
                  samples={DISCOVER_SAMPLES}
                  onPick={(url) => {
                    setDiscActionKey((k) => k + 1)
                    void runDiscover(url).catch(() => {})
                  }}
                />
                <div className="flex flex-wrap items-center gap-5">
                  <Switch size="sm" label="抓取全文" checked={discFullText} onChange={setDiscFullText} />
                  <Switch size="sm" label="图片中转" checked={discProxy} onChange={setDiscProxy} />
                </div>
              </div>

              <Disclosure title="高级选项" hint="提取提示词 · 忽略原生 RSS" icon={<AppIcon icon={SparklesIcon} />}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <TextInput
                    size="sm"
                    value={discHint}
                    onValueChange={setDiscHint}
                    placeholder="可选：说明想提取的内容（如仅保留原创文章）"
                    wrapperClassName="w-full sm:flex-1"
                  />
                  <Switch size="sm" label="忽略原生 RSS" checked={discForceAI} onChange={setDiscForceAI} />
                </div>
              </Disclosure>

              {discRes && (
                <div className="anim-rise hairline-t grid gap-5 pt-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
                  {/* Preview */}
                  <div className="min-w-0 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <SectionLabel>预览 · {(discRes.preview_items || []).length} 条</SectionLabel>
                    </div>
                    {discRes.error && (
                      <InlineAlert tone="err" title="识别遇到问题">
                        {discRes.error}
                      </InlineAlert>
                    )}
                    {discRes.preview_items && discRes.preview_items.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        {discRes.preview_items.slice(0, 8).map((it, idx) => (
                          <PreviewCard key={`${it.canonical_url}-${idx}`} item={it} i={idx} />
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        icon={<AppIcon icon={EyeIcon} />}
                        title="没有识别到条目"
                        hint="试试可视化微调，或在高级选项中补充提取提示。"
                        className="py-10"
                      />
                    )}
                  </div>

                  {/* Inspector */}
                  <aside className="order-first min-w-0 space-y-4 lg:order-none lg:border-l lg:border-border lg:pl-6">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Pill tone="neutral">{discRes.level_used || 'L0'}</Pill>
                      {discRes.strategy && <Pill tone="neutral">{discRes.strategy}</Pill>}
                      <Pill tone={discRes.used_ai ? 'accent' : 'ok'} dot>
                        {discRes.used_ai ? 'AI 规则' : '零成本解析'}
                      </Pill>
                    </div>
                    {discRes.validation_notes?.[0] && (
                      <p className="text-xs leading-relaxed text-muted-foreground">{discRes.validation_notes[0]}</p>
                    )}
                    <FieldRow label="订阅名称">
                      <TextInput value={saveName} onValueChange={setSaveName} placeholder="输入订阅名称" />
                    </FieldRow>
                    <FieldRow label="刷新频率">
                      <SelectField value={savePoll} onValueChange={setSavePoll} options={POLL_OPTIONS} className="w-full" />
                    </FieldRow>
                    <div className="space-y-2 pt-1">
                      <GlassButton
                        aria-label="订阅并复制 RSS"
                        size="md"
                        material="tinted"
                        className={`w-full ${GLASS.accent}`}
                        disabled={savingDisc}
                        onClick={saveDiscovered}
                      >
                        {savingDisc ? '保存中…' : '订阅并复制'}
                      </GlassButton>
                      <QuietButton
                        size="md"
                        variant="ghost"
                        className="w-full"
                        onClick={() => onOpenVisual(discRes.site_url || discUrl)}
                      >
                        <AppIcon icon={Cursor02Icon} /> 可视化微调
                      </QuietButton>
                    </div>
                    {saveRecipe && (
                      <Disclosure title="提取规则 YAML" hint="查看 / 编辑">
                        <textarea
                          value={saveRecipe}
                          onChange={(e) => setSaveRecipe(e.target.value)}
                          rows={8}
                          spellCheck={false}
                          className="plain-textarea font-mono text-xs"
                        />
                      </Disclosure>
                    )}
                  </aside>
                </div>
              )}
            </div>
          )}

          {/* ── Workbench 2: Visual Custom Subscription Entry ── */}
          {workbenchMode === 'visual' && (
            <div className="space-y-5">
              <ol className="stagger grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {VISUAL_STEPS.map((s, idx) => (
                  <li key={s.title} className="surface-inset relative flex items-start gap-3 rounded-[14px] p-3.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-surface/80 text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)] [&_svg]:size-4">
                      <AppIcon icon={s.icon} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[13px] font-semibold text-foreground">
                        <span className="text-[11px] font-medium text-faint tabular">0{idx + 1}</span>
                        {s.title}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{s.desc}</p>
                    </div>
                    {idx < VISUAL_STEPS.length - 1 && (
                      <span className="absolute top-1/2 -right-[13px] z-10 hidden size-4 -translate-y-1/2 items-center justify-center text-faint sm:flex [&_svg]:size-3.5">
                        <AppIcon icon={ArrowRight01Icon} />
                      </span>
                    )}
                  </li>
                ))}
              </ol>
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
                <TextInput
                  size="lg"
                  value={visUrl}
                  onValueChange={setVisUrl}
                  start={<AppIcon icon={Cursor02Icon} />}
                  placeholder="输入任意网页链接，打开可视化选取画布"
                  wrapperClassName="w-full sm:flex-1"
                />
                <GlassButton
                  aria-label="打开画布"
                  type="submit"
                  size="md"
                  material="tinted"
                  className={GLASS.primary}
                  icon={<AppIcon icon={Cursor02Icon} />}
                  iconPosition="start"
                >
                  打开画布
                </GlassButton>
              </form>
              <SampleChips
                label="试试"
                samples={VISUAL_SAMPLES}
                onPick={(url) => {
                  setVisUrl(url)
                  onOpenVisual(url)
                }}
              />
            </div>
          )}

          {/* ── Workbench 3: Import External RSS / OPML ── */}
          {workbenchMode === 'import' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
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
                <span className="text-xs text-muted-foreground">
                  {impSubMode === 'single' ? '解析一个 Feed，配置处理管线后生成新地址' : '粘贴链接列表或上传 OPML，一次导入多个订阅'}
                </span>
              </div>

              <div key={impSubMode} className="anim-rise space-y-4">
                {impSubMode === 'single' && (
                  <>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        void runRssProbe()
                      }}
                      className="flex flex-col gap-2 sm:flex-row sm:items-center"
                    >
                      <TextInput
                        size="lg"
                        value={impUrl}
                        onValueChange={setImpUrl}
                        start={<AppIcon icon={RssIcon} />}
                        placeholder="粘贴 RSS / Atom / JSON Feed 链接"
                        wrapperClassName="w-full sm:flex-1"
                      />
                      <GlassButton
                        aria-label="解析预览"
                        type="submit"
                        size="md"
                        material="tinted"
                        className={GLASS.primary}
                        disabled={probing}
                      >
                        {probing ? '解析中…' : '解析预览'}
                      </GlassButton>
                    </form>

                    <SampleChips label="示例" samples={RSS_SAMPLES} onPick={(url) => void runRssProbe(url)} />

                    <Disclosure title="代理与自定义请求头" hint="可选">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <FieldRow label="代理地址">
                          <TextInput
                            size="sm"
                            value={impProxyUrl}
                            onValueChange={setImpProxyUrl}
                            placeholder="如 socks5://127.0.0.1:1080"
                          />
                        </FieldRow>
                        <FieldRow label="请求头 JSON">
                          <TextInput
                            size="sm"
                            value={impHeadersText}
                            onValueChange={setImpHeadersText}
                            placeholder='如 {"Authorization":"Bearer ..."}'
                            className="font-mono"
                          />
                        </FieldRow>
                      </div>
                    </Disclosure>

                    {probe && (
                      <div className="anim-rise hairline-t grid gap-5 pt-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-6">
                        {/* Configure */}
                        <div className="min-w-0 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Pill tone="accent">
                                {(probe.feed_type || 'rss').toUpperCase()}
                                {probe.feed_version ? ` ${probe.feed_version}` : ''}
                              </Pill>
                              <Pill tone="neutral">{probe.level_used || 'L0'}</Pill>
                              <Pill tone="ok" dot>
                                {probe.item_count || 0} 条 · {probe.latency_ms || 0}ms
                              </Pill>
                              {probe.existing_source && (
                                <button
                                  type="button"
                                  onClick={() => copyText(probe.existing_source!.rss_url, '已复制已有 RSS')}
                                  className="inline-flex h-5 items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2 text-[11px] font-medium text-amber-700 transition-colors hover:bg-amber-500/15 dark:text-amber-300 [&_svg]:size-3"
                                >
                                  已存在 · 复制链接 <AppIcon icon={Copy01Icon} />
                                </button>
                              )}
                            </div>
                            <QuietButton
                              size="xs"
                              variant="ghost"
                              onClick={() => {
                                setProbe(null)
                                setImpCreated(null)
                              }}
                            >
                              清空重选
                            </QuietButton>
                          </div>

                          {probe.discovered_feeds && probe.discovered_feeds.length > 1 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="mr-0.5 text-[11px] font-medium text-faint">发现多个源</span>
                              {probe.discovered_feeds.map((c) => (
                                <Chip
                                  key={c.url}
                                  active={c.url === probe.feed_url}
                                  title={c.url}
                                  onClick={() => void runRssProbe(c.url)}
                                  className="max-w-[220px]"
                                >
                                  <span className="truncate">{c.title || c.url}</span>
                                </Chip>
                              ))}
                            </div>
                          )}

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <FieldRow label="订阅名称">
                              <TextInput value={impName} onValueChange={setImpName} />
                            </FieldRow>
                            <FieldRow label="自定义路径 (Slug)">
                              <TextInput value={impSlug} onValueChange={setImpSlug} placeholder="自动生成" />
                            </FieldRow>
                            <FieldRow label="刷新频率">
                              <SelectField value={impPoll} onValueChange={setImpPoll} options={POLL_OPTIONS} className="w-full" />
                            </FieldRow>
                          </div>

                          <CopyField
                            label="新订阅地址"
                            value={`${baseUrl}/feeds/${impSlug.trim() || probe.suggested_slug || 'feed'}.xml`}
                            copyLabel="已复制新地址"
                          />

                          {/* Processing pipeline */}
                          <div>
                            <SectionLabel className="mb-1.5">处理管线</SectionLabel>
                            <div className="surface-inset divide-y divide-border rounded-[14px] px-3.5">
                              <div>
                                <SettingToggleRow
                                  label="启用翻译"
                                  hint="将标题与正文译为目标语言"
                                  control={<RowSwitch checked={impTrEnabled} onChange={setImpTrEnabled} />}
                                />
                                <Collapse open={impTrEnabled}>
                                  <div className="space-y-3 pt-1 pb-3.5">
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
                                      <FieldRow label="目标语言">
                                        <SelectField
                                          size="sm"
                                          value={impTrLang}
                                          onValueChange={setImpTrLang}
                                          options={LANG_OPTIONS}
                                          className="w-full"
                                        />
                                      </FieldRow>
                                      <FieldRow label="翻译引擎">
                                        <SelectField
                                          size="sm"
                                          value={impTrEngine}
                                          onValueChange={setImpTrEngine}
                                          options={engineOptions}
                                          className="w-full"
                                        />
                                      </FieldRow>
                                      <FieldRow label="翻译范围">
                                        <SelectField
                                          size="sm"
                                          value={impTrScope}
                                          onValueChange={setImpTrScope}
                                          options={SCOPE_OPTIONS}
                                          className="w-full"
                                        />
                                      </FieldRow>
                                    </div>
                                    {translatorStatus}
                                  </div>
                                </Collapse>
                              </div>
                              <SettingToggleRow
                                label="抓取全文"
                                hint="抓取原文全文，替代 Feed 摘要"
                                control={<RowSwitch checked={impFullText} onChange={setImpFullText} />}
                              />
                              <SettingToggleRow
                                label="图片中转"
                                hint="代理图片，绕过防盗链"
                                control={<RowSwitch checked={impProxy} onChange={setImpProxy} />}
                              />
                            </div>
                          </div>

                          <div className="flex justify-end">
                            <GlassButton
                              aria-label="导入并生成新 RSS"
                              size="md"
                              material="tinted"
                              className={GLASS.accent}
                              disabled={importingSingle}
                              onClick={confirmSingleImport}
                            >
                              {importingSingle ? '导入中…' : '导入并生成新 RSS'}
                            </GlassButton>
                          </div>

                          {createdCard}
                        </div>

                        {/* Preview */}
                        <div className="min-w-0 space-y-3">
                          <SectionLabel>预览 · {(probe.preview_items || []).length} 条</SectionLabel>
                          {probe.preview_items && probe.preview_items.length > 0 ? (
                            <div className="grid grid-cols-1 gap-2.5">
                              {probe.preview_items.slice(0, 8).map((it, idx) => (
                                <PreviewCard key={`${it.canonical_url}-${idx}`} item={it} i={idx} />
                              ))}
                            </div>
                          ) : (
                            <EmptyState icon={<AppIcon icon={EyeIcon} />} title="暂无预览条目" className="py-10" />
                          )}
                        </div>
                      </div>
                    )}

                    {!probe && createdCard}
                  </>
                )}

                {impSubMode === 'batch' && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".opml,.xml,.txt"
                      className="hidden"
                      onChange={(e) => handleOpmlFileChange(e.target.files?.[0] || null)}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <QuietButton size="sm" onClick={() => fileInputRef.current?.click()}>
                        <AppIcon icon={Upload01Icon} /> 上传 OPML
                      </QuietButton>
                      <GlassButton
                        aria-label="解析列表"
                        size="sm"
                        material="tinted"
                        className={GLASS.primary}
                        disabled={parsingBatch}
                        onClick={() => void parseBatchList()}
                      >
                        {parsingBatch ? '解析中…' : '解析列表'}
                      </GlassButton>
                      <QuietButton
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setBatchText('')
                          setOpmlFileInfo('')
                          setBatchParsed(null)
                          setBatchResults(null)
                        }}
                      >
                        清空
                      </QuietButton>
                      {opmlFileInfo && (
                        <span className="anim-fade inline-flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5">
                          <AppIcon icon={File01Icon} />
                          {opmlFileInfo}
                        </span>
                      )}
                    </div>

                    <textarea
                      value={batchText}
                      onChange={(e) => setBatchText(e.target.value)}
                      rows={5}
                      className="plain-textarea font-mono text-xs"
                      placeholder={'粘贴 OPML XML，或每行一个链接（支持「名称 | 链接」）'}
                    />

                    {batchParsed && (
                      <div className="anim-rise hairline-t grid gap-5 pt-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
                        {/* Feed list */}
                        <div className="min-w-0 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Pill tone="neutral">{batchParsed.format === 'opml' ? 'OPML' : '文本列表'}</Pill>
                              <Pill tone="ok">共 {batchParsed.total} 个</Pill>
                              {batchParsed.existing_count > 0 && <Pill tone="warn">已有 {batchParsed.existing_count}</Pill>}
                              <span className="ml-1 text-xs text-muted-foreground tabular">
                                已选 <span className="font-semibold text-foreground">{selectedBatchUrls.size}</span> / {selectableBatch}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <QuietButton
                                size="xs"
                                variant="ghost"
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
                              </QuietButton>
                              <QuietButton
                                size="xs"
                                variant="ghost"
                                onClick={() =>
                                  setSelectedBatchUrls(
                                    new Set(batchParsed.feeds.filter((f) => !f.self_loop).map((f) => f.url)),
                                  )
                                }
                              >
                                全选
                              </QuietButton>
                              <QuietButton size="xs" variant="ghost" onClick={() => setSelectedBatchUrls(new Set())}>
                                清空
                              </QuietButton>
                            </div>
                          </div>

                          {batchParsed.feeds.length > 0 ? (
                            <div className="thin-scroll max-h-[22rem] overflow-y-auto rounded-[14px] border border-border">
                              <div className="stagger divide-y divide-border">
                                {batchParsed.feeds.map((f) => {
                                  const checked = selectedBatchUrls.has(f.url)
                                  return (
                                    <div
                                      key={f.url}
                                      className={`flex min-h-12 items-center justify-between gap-3 px-3.5 py-2 transition-colors hover:bg-muted ${
                                        checked ? 'bg-accent-soft/40' : ''
                                      }`}
                                    >
                                      <div className="flex min-w-0 items-center gap-3">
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
                                          <div className="truncate text-[13px] font-medium text-foreground">{f.name || f.url}</div>
                                          <div className="truncate font-mono text-[11px] text-faint">{f.url}</div>
                                        </div>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1.5">
                                        {f.category && <Pill className="hidden sm:inline-flex">{f.category}</Pill>}
                                        {f.self_loop && <Pill tone="err">自身循环</Pill>}
                                        {f.already_exists && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              f.existing_rss_url && copyText(f.existing_rss_url, '已复制已有 RSS')
                                            }
                                            className="inline-flex h-5 items-center rounded-full border border-amber-500/25 bg-amber-500/10 px-2 text-[11px] font-medium text-amber-700 transition-colors hover:bg-amber-500/15 dark:text-amber-300"
                                          >
                                            已存在
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          ) : (
                            <EmptyState icon={<AppIcon icon={RssIcon} />} title="没有解析到订阅" className="py-10" />
                          )}
                        </div>

                        {/* Options */}
                        <aside className="min-w-0 space-y-4 lg:border-l lg:border-border lg:pl-6">
                          <div>
                            <SectionLabel className="mb-1.5">导入选项</SectionLabel>
                            <div className="surface-inset divide-y divide-border rounded-[14px] px-3.5">
                              <SettingToggleRow
                                label="跳过已存在"
                                hint="已订阅的链接不重复导入"
                                control={<RowSwitch checked={batchSkipDup} onChange={setBatchSkipDup} />}
                              />
                              <div>
                                <SettingToggleRow
                                  label="启用翻译"
                                  hint="导入后排队翻译"
                                  control={<RowSwitch checked={batchTrEnabled} onChange={setBatchTrEnabled} />}
                                />
                                <Collapse open={batchTrEnabled}>
                                  <div className="space-y-3 pt-1 pb-3.5">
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
                                    <FieldRow label="目标语言">
                                      <SelectField
                                        size="sm"
                                        value={batchTrLang}
                                        onValueChange={setBatchTrLang}
                                        options={LANG_OPTIONS}
                                        className="w-full"
                                      />
                                    </FieldRow>
                                    <FieldRow label="翻译引擎">
                                      <SelectField
                                        size="sm"
                                        value={batchTrEngine}
                                        onValueChange={setBatchTrEngine}
                                        options={engineOptions}
                                        className="w-full"
                                      />
                                    </FieldRow>
                                    <FieldRow label="翻译范围">
                                      <SelectField
                                        size="sm"
                                        value={batchTrScope}
                                        onValueChange={setBatchTrScope}
                                        options={SCOPE_OPTIONS}
                                        className="w-full"
                                      />
                                    </FieldRow>
                                  </div>
                                </Collapse>
                              </div>
                              <SettingToggleRow
                                label="抓取全文"
                                hint="抓取原文全文"
                                control={<RowSwitch checked={batchFullText} onChange={setBatchFullText} />}
                              />
                              <SettingToggleRow
                                label="图片中转"
                                hint="代理图片，绕过防盗链"
                                control={<RowSwitch checked={batchProxy} onChange={setBatchProxy} />}
                              />
                            </div>
                          </div>
                          <GlassButton
                            aria-label="批量导入"
                            size="md"
                            material="tinted"
                            className={`w-full ${GLASS.accent}`}
                            disabled={importingBatch || selectedBatchUrls.size === 0}
                            onClick={submitBatchImport}
                          >
                            {importingBatch ? `导入中 ${batchProgress}` : `批量导入 (${selectedBatchUrls.size})`}
                          </GlassButton>
                        </aside>
                      </div>
                    )}

                    {batchResults && (
                      <div className="anim-rise hairline-t space-y-3 pt-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="mr-1 text-[13px] font-semibold text-foreground">导入结果</span>
                            <Pill tone="ok">成功 {batchResults.imported}</Pill>
                            <Pill tone="neutral">跳过 {batchResults.skipped}</Pill>
                            {batchResults.failed > 0 && <Pill tone="err">失败 {batchResults.failed}</Pill>}
                            {batchResults.translation_queued > 0 && (
                              <Pill tone="accent">已排队翻译 {batchResults.translation_queued}</Pill>
                            )}
                          </div>
                          <QuietButton size="xs" onClick={() => void downloadOPML()}>
                            <AppIcon icon={Download01Icon} /> 导出 OPML
                          </QuietButton>
                        </div>
                        <ShareBar
                          height={8}
                          segments={[
                            { value: batchResults.imported, tone: 'ok', label: '成功' },
                            { value: batchResults.skipped, tone: 'neutral', label: '跳过' },
                            { value: batchResults.failed, tone: 'err', label: '失败' },
                          ]}
                        />
                        {batchResults.results.length > 0 && (
                          <div className="thin-scroll max-h-64 overflow-y-auto rounded-[14px] border border-border">
                            <div className="stagger divide-y divide-border">
                              {batchResults.results.map((r, i) => (
                                <div key={`${r.url}-${i}`} className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-1.5">
                                  <div className="min-w-0">
                                    <div className="truncate text-[13px] font-medium text-foreground">{r.name || r.url}</div>
                                    {r.error && <div className="truncate text-[11px] text-err">{r.error}</div>}
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1.5">
                                    <Pill tone={r.status === 'imported' ? 'ok' : r.status === 'error' ? 'err' : 'neutral'}>
                                      {r.status === 'imported' ? '成功' : r.status === 'error' ? '失败' : '跳过'}
                                    </Pill>
                                    {r.feed_urls?.rss && (
                                      <IconButton
                                        size="xs"
                                        aria-label="复制新 RSS"
                                        onClick={() => copyText(r.feed_urls!.rss!, '已复制新 RSS')}
                                      >
                                        <AppIcon icon={Copy01Icon} />
                                      </IconButton>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* ── Workbench 4: Newsletter / Push / Presets ── */}
          {workbenchMode === 'channels' && (
            <div className="stagger grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {/* Newsletter */}
              <ChannelCard icon={Mail01Icon} title="邮件简报" subtitle="生成专属收信邮箱，邮件自动转为 RSS">
                <div className="flex gap-2">
                  <TextInput
                    size="lg"
                    value={nlName}
                    onValueChange={setNlName}
                    placeholder="简报名称，如 Ben's Bites"
                    wrapperClassName="min-w-0 flex-1"
                  />
                  <GlassButton
                    aria-label="生成邮箱"
                    size="md"
                    material="tinted"
                    className={GLASS.accent}
                    disabled={nlCreating}
                    onClick={createNewsletter}
                  >
                    {nlCreating ? '生成中…' : '生成邮箱'}
                  </GlassButton>
                </div>
                {nlCreated && (
                  <div className="anim-rise space-y-2.5 border-t border-border pt-3.5">
                    <CopyField label="收信邮箱" value={nlCreated.address} copyLabel="已复制邮箱" />
                    <CopyField label="RSS" value={nlCreated.rss} copyLabel="已复制 RSS" />
                    <QuietButton
                      size="xs"
                      onClick={async () => {
                        try {
                          await api(`/api/v1/sources/${nlCreated.id}/test-email`, { method: 'POST', body: '{}' })
                          toast.success('已写入测试邮件')
                          await onDataChanged()
                        } catch (err) {
                          toast.error((err as Error).message || '测试失败')
                        }
                      }}
                    >
                      <AppIcon icon={Mail01Icon} /> 发测试邮件
                    </QuietButton>
                  </div>
                )}
              </ChannelCard>

              {/* Push Ingest */}
              <ChannelCard icon={Share08Icon} title="推送通道" subtitle="供浏览器伴侣或 Webhook 推送条目">
                <div className="flex gap-2">
                  <TextInput
                    size="lg"
                    value={pushName}
                    onValueChange={setPushName}
                    placeholder="通道名称，如 稍后阅读"
                    wrapperClassName="min-w-0 flex-1"
                  />
                  <GlassButton
                    aria-label="创建通道"
                    size="md"
                    material="tinted"
                    className={GLASS.accent}
                    disabled={pushCreating}
                    onClick={createPushChannel}
                  >
                    {pushCreating ? '创建中…' : '创建通道'}
                  </GlassButton>
                </div>
                {pushCreated && (
                  <div className="anim-rise space-y-2.5 border-t border-border pt-3.5">
                    <CopyField label="Source ID" value={pushCreated.id} copyLabel="已复制 Source ID" />
                    <CopyField label="Push Token" value={pushCreated.token} copyLabel="已复制 Token" />
                    <CopyField label="RSS" value={pushCreated.rss} copyLabel="已复制 RSS" />
                  </div>
                )}
              </ChannelCard>

              {/* Curated Presets */}
              <ChannelCard
                icon={SparklesIcon}
                title="精选预设"
                subtitle="一键导入内置优质源"
                className="md:col-span-2 xl:col-span-1"
              >
                {presets.length > 0 ? (
                  <div className="-my-1 divide-y divide-border">
                    {presets.slice(0, 4).map((p) => (
                      <div key={p.name} className="flex min-h-12 items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-medium text-foreground">{p.name}</div>
                          {p.description && <div className="truncate text-[11px] text-muted-foreground">{p.description}</div>}
                        </div>
                        <QuietButton size="xs" disabled={presetBusy === p.name} onClick={() => void importPreset(p)}>
                          {presetBusy === p.name ? '导入中' : '导入'}
                        </QuietButton>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState icon={<AppIcon icon={SparklesIcon} />} title="暂无预设" className="py-8" />
                )}
              </ChannelCard>
            </div>
          )}
        </div>
      </Panel>
    </div>
  )
}

/** Page header: title, one-line purpose, engine pill and a quiet shortcut. */
function PageHeaderBlock({
  llmOn,
  model,
  onManage,
}: {
  llmOn: boolean
  model?: string
  onManage: () => void
}) {
  return (
    <PageHeader
      icon={<AppIcon icon={DashboardSquare01Icon} />}
      title="总览"
      description="一眼看清抓取与订阅健康，并从网页、RSS 或通道快速新建订阅。"
      meta={
        <Pill tone={llmOn ? 'accent' : 'neutral'} dot>
          {llmOn ? `AI · ${model || 'LLM'}` : '零 LLM 确定性引擎'}
        </Pill>
      }
      actions={
        <QuietButton size="md" onClick={onManage}>
          <AppIcon icon={RssIcon} /> 管理订阅
        </QuietButton>
      }
    />
  )
}
