import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import {
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuSeparator,
  GlassDropdownMenuTrigger,
} from '@/components/liquid-glass/glass-dropdown-menu'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BookOpen01Icon,
  Copy01Icon,
  ListViewIcon,
  Mail01Icon,
  MoreHorizontalIcon,
  PlusSignIcon,
  RefreshIcon,
  RssIcon,
  Search01Icon,
  Share08Icon,
  TranslateIcon,
} from '@/components/Icons'
import {
  ConfirmDialog,
  FormatsDialog,
  PushInfoDialog,
  RecipeDialog,
  SourceSettingsDialog,
} from '@/components/GlobalModals'
import {
  EmptyState,
  GLASS,
  IconButton,
  InlineAlert,
  Meter,
  PageHeader,
  Panel,
  Pill,
  Ring,
  SelectField,
  ShareBar,
  StatTile,
  StatusDot,
  TextInput,
  type Tone,
} from '@/components/ui'
import {
  api,
  copyText,
  formatNextFetch,
  formatPollInterval,
  langLabel,
} from '@/lib/api'
import type { Source, Translator } from '@/lib/types'

type SourceFilter = 'all' | 'ok' | 'attention' | 'imported' | 'optimized' | 'special'

const OPTIMIZED_RE = /(x\.com|twitter\.com|telegram\.me|telegram\.dog|telegram:\/\/|tg:\/\/|\/\/(?:www\.)?t\.me(?:\/|$)|wechat:\/\/|mp\.weixin\.qq\.com|xiaohongshu\.com|zhihu\.com|bsky\.app)/i

const FILTERS: { value: SourceFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'ok', label: '正常' },
  { value: 'attention', label: '待处理' },
  { value: 'imported', label: '导入' },
  { value: 'optimized', label: '平台' },
  { value: 'special', label: '通道' },
]

const isAttention = (s: Source) => s.last_status === 'error' || s.last_status === 'auth_expired' || !s.enabled

/** Same predicate the list uses — shared so the tab counts always agree with the rows. */
function matchesFilter(s: Source, filter: SourceFilter): boolean {
  const isAttn = isAttention(s)
  if (filter === 'ok' && isAttn) return false
  if (filter === 'attention' && !isAttn) return false
  if (filter === 'imported' && !(s.tags || []).includes('imported-rss')) return false
  if (filter === 'optimized' && !OPTIMIZED_RE.test(s.url || '')) return false
  if (filter === 'special' && s.type !== 'newsletter' && s.type !== 'push') return false
  return true
}

function matchesQuery(s: Source, q: string): boolean {
  if (!q) return true
  const hay = `${s.name} ${s.url || ''} ${s.slug} ${s.inbound_address || ''}`.toLowerCase()
  return hay.includes(q)
}

/** 0–100 progress from the last fetch toward the next scheduled fetch, or null when unknown. */
function fetchProgress(s: Source): number | null {
  if (!s.next_fetch_at) return null
  const next = new Date(s.next_fetch_at).getTime()
  if (Number.isNaN(next)) return null
  let last = s.last_fetch_at ? new Date(s.last_fetch_at).getTime() : NaN
  if (Number.isNaN(last) || last >= next) {
    if (!s.poll_interval_sec || s.poll_interval_sec <= 0) return null
    last = next - s.poll_interval_sec * 1000
  }
  const pct = ((Date.now() - last) / (next - last)) * 100
  return Math.max(0, Math.min(100, pct))
}

function latencyTone(ms: number): Tone {
  if (ms < 1500) return 'ok'
  if (ms < 5000) return 'warn'
  return 'err'
}

/** Compact page list: 1 … 4 5 6 … 12 */
function pageList(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const out: (number | 'gap')[] = [1]
  const from = Math.max(2, current - 1)
  const to = Math.min(total - 1, current + 1)
  if (from > 2) out.push('gap')
  for (let p = from; p <= to; p++) out.push(p)
  if (to < total - 1) out.push('gap')
  out.push(total)
  return out
}

interface SourcesPanelProps {
  sources: Source[]
  translators: Translator[]
  publicURL: string
  onRefresh: () => Promise<void>
  onOpenReader: (src: Source) => void
  onJumpImport: () => void
}

export function SourcesPanel({
  sources,
  translators,
  publicURL,
  onRefresh,
  onOpenReader,
  onJumpImport,
}: SourcesPanelProps) {
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [filter, setFilter] = useState<SourceFilter>('all')
  const [pageSize, setPageSize] = useState(25)
  const [page, setPage] = useState(1)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [, setTick] = useState(0)

  // Modal targets
  const [formatsTarget, setFormatsTarget] = useState<Source | null>(null)
  const [pushTarget, setPushTarget] = useState<Source | null>(null)
  const [settingsTarget, setSettingsTarget] = useState<Source | null>(null)
  const [recipeTarget, setRecipeTarget] = useState<Source | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Source | null>(null)

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQuery(query.trim().toLowerCase())
      setPage(1)
    }, 120)
    return () => window.clearTimeout(t)
  }, [query])

  useEffect(() => {
    setPage(1)
  }, [filter, pageSize])

  useEffect(() => {
    const id = window.setInterval(() => setTick((x) => x + 1), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const filtered = useMemo(() => {
    return sources.filter((s) => matchesFilter(s, filter) && matchesQuery(s, debouncedQuery))
  }, [sources, filter, debouncedQuery])

  // Per-filter counts (respecting the current search) for the tab labels.
  const filterCounts = useMemo(() => {
    const searched = sources.filter((s) => matchesQuery(s, debouncedQuery))
    const out = {} as Record<SourceFilter, number>
    for (const f of FILTERS) out[f.value] = searched.filter((s) => matchesFilter(s, f.value)).length
    return out
  }, [sources, debouncedQuery])

  // KPI summary derived from the full list.
  const summary = useMemo(() => {
    let ok = 0
    let err = 0
    let auth = 0
    let paused = 0
    let translated = 0
    let fullText = 0
    let items = 0
    for (const s of sources) {
      if (!s.enabled) paused++
      else if (s.last_status === 'auth_expired') auth++
      else if (s.last_status === 'error') err++
      else ok++
      if (s.translation?.enabled) translated++
      if (s.full_text) fullText++
      items += s.item_count || 0
    }
    return { total: sources.length, ok, err, auth, paused, attention: err + auth + paused, translated, fullText, items }
  }, [sources])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageStart = (safePage - 1) * pageSize
  const pageItems = useMemo(
    () => filtered.slice(pageStart, pageStart + pageSize),
    [filtered, pageStart, pageSize],
  )

  const base = (publicURL || location.origin).replace(/\/$/, '')

  const triggerFetch = async (s: Source) => {
    setBusyId(s.id)
    try {
      const res = await api<{ status?: string; items_new?: number; latency_ms?: number }>(
        `/api/v1/sources/${s.id}/fetch`,
        { method: 'POST' },
      )
      toast.success(
        res.status === 'not_modified'
          ? '内容无更新 (304)'
          : `更新完成 · 新增 ${res.items_new ?? 0} 篇`,
      )
      await onRefresh()
    } catch (err) {
      toast.error((err as Error).message || '更新失败')
    } finally {
      setBusyId(null)
    }
  }

  const sendTestEmail = async (s: Source) => {
    setBusyId(s.id)
    try {
      await api(`/api/v1/sources/${s.id}/test-email`, { method: 'POST', body: '{}' })
      toast.success('已发送测试简报')
      await onRefresh()
    } catch (err) {
      toast.error((err as Error).message || '测试失败')
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    await api(`/api/v1/sources/${deleteTarget.id}`, { method: 'DELETE' })
    toast.success(`已删除「${deleteTarget.name}」`)
    setDeleteTarget(null)
    await onRefresh()
  }

  const refreshList = async () => {
    setRefreshing(true)
    try {
      await onRefresh()
    } finally {
      setRefreshing(false)
    }
  }

  const statusMeta = (s: Source): { label: string; tone: 'ok' | 'warn' | 'err' | 'neutral' } => {
    if (!s.enabled) return { label: '已暂停', tone: 'neutral' }
    if (s.last_status === 'auth_expired') return { label: '需重登', tone: 'warn' }
    if (s.last_status === 'error') return { label: '异常', tone: 'err' }
    return { label: '正常', tone: 'ok' }
  }

  const okPct = summary.total ? Math.round((summary.ok / summary.total) * 100) : 0
  const trPct = summary.total ? Math.round((summary.translated / summary.total) * 100) : 0

  const importButton = (
    <GlassButton
      aria-label="导入 RSS"
      size="sm"
      material="tinted"
      className={GLASS.primary}
      icon={<AppIcon icon={PlusSignIcon} />}
      iconPosition="start"
      onClick={onJumpImport}
    >
      导入 RSS
    </GlassButton>
  )

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<AppIcon icon={RssIcon} />}
        title="订阅"
        description="管理全部订阅源：状态、调度、翻译与输出格式一目了然。"
        meta={
          summary.attention > 0 ? (
            <Pill tone="warn" dot>
              {summary.attention} 项待处理
            </Pill>
          ) : summary.total > 0 ? (
            <Pill tone="ok" dot>
              全部正常
            </Pill>
          ) : undefined
        }
        actions={
          <>
            <IconButton aria-label="刷新列表" size="sm" variant="outline" disabled={refreshing} onClick={() => void refreshList()}>
              <AppIcon icon={RefreshIcon} className={refreshing ? 'spin' : undefined} />
            </IconButton>
            {importButton}
          </>
        }
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatTile
          i={0}
          label="订阅总数"
          value={summary.total}
          unit="个"
          icon={<AppIcon icon={RssIcon} />}
          hint={`共收录 ${summary.items.toLocaleString()} 篇`}
          onClick={() => setFilter('all')}
          visual={
            <ShareBar
              className="w-16 sm:w-24"
              segments={[
                { value: summary.ok, tone: 'ok', label: '正常' },
                { value: summary.auth, tone: 'warn', label: '需重登' },
                { value: summary.err, tone: 'err', label: '异常' },
                { value: summary.paused, tone: 'neutral', label: '已暂停' },
              ]}
            />
          }
        />
        <StatTile
          i={1}
          label="运行正常"
          value={summary.ok}
          tone="ok"
          hint={`健康率 ${okPct}%`}
          onClick={() => setFilter('ok')}
          visual={<Ring value={okPct} size={40} stroke={5} tone="ok" />}
        />
        <StatTile
          i={2}
          label="待处理"
          value={summary.attention}
          tone={summary.attention > 0 ? (summary.err > 0 ? 'err' : 'warn') : 'neutral'}
          hint={`异常 ${summary.err} · 需重登 ${summary.auth} · 暂停 ${summary.paused}`}
          onClick={() => setFilter('attention')}
        />
        <StatTile
          i={3}
          label="已开启翻译"
          value={summary.translated}
          icon={<AppIcon icon={TranslateIcon} />}
          hint={`全文抓取 ${summary.fullText} 个`}
          visual={<Ring value={trPct} size={40} stroke={5} tone="accent" />}
        />
      </div>

      <Panel padding="none" i={4} className="overflow-hidden">
        {/* Toolbar */}
        <div className="hairline-b flex flex-col gap-3 px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-full overflow-x-auto no-scrollbar">
            <GlassTabs
              aria-label="订阅分组筛选"
              size="sm"
              value={filter}
              onValueChange={setFilter}
              options={FILTERS.map((f) => ({
                value: f.value,
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    {f.label}
                    <span className="text-[11px] font-medium opacity-55 tabular">{filterCounts[f.value]}</span>
                  </span>
                ),
              }))}
            />
          </div>
          <div className="flex items-center gap-2">
            <TextInput
              size="sm"
              value={query}
              onValueChange={setQuery}
              start={<AppIcon icon={Search01Icon} />}
              placeholder="筛选名称、链接或路径…"
              wrapperClassName="min-w-0 flex-1 lg:w-64 lg:flex-none"
            />
            <SelectField
              size="sm"
              aria-label="每页显示数量"
              value={String(pageSize)}
              onValueChange={(v) => setPageSize(Number(v) || 25)}
              options={[
                { value: '25', label: '25 / 页' },
                { value: '50', label: '50 / 页' },
                { value: '100', label: '100 / 页' },
              ]}
              className="w-[92px] shrink-0"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={<AppIcon icon={sources.length === 0 ? RssIcon : Search01Icon} />}
              title={sources.length === 0 ? '暂无订阅源' : '没有匹配的订阅'}
              hint={sources.length === 0 ? '在「总览」粘贴任意网址或导入外部 RSS 开始使用。' : '尝试更换筛选条件或关键词。'}
              action={sources.length === 0 ? importButton : undefined}
            />
          </div>
        ) : (
          <div>
            {/* Column header (desktop) */}
            <div className="hairline-b hidden grid-cols-[minmax(0,1.55fr)_minmax(0,1.25fr)_56px_76px_150px_148px] items-center gap-4 px-5 py-2 text-[11px] font-medium text-faint lg:grid">
              <span>订阅源</span>
              <span>地址</span>
              <span className="text-right">条目</span>
              <span className="text-right">延迟</span>
              <span>调度</span>
              <span className="text-right">操作</span>
            </div>

            <div key={`${filter}-${safePage}-${pageSize}`} className="stagger divide-y divide-border">
              {pageItems.map((s) => {
                const st = statusMeta(s)
                const rssUrl = `${base}/feeds/${s.slug}.xml`
                const isImported = (s.tags || []).includes('imported-rss')
                const isBusy = busyId === s.id
                const progress = s.type === 'web' ? fetchProgress(s) : null
                const address = s.inbound_address || s.url || `/feeds/${s.slug}.xml`

                let schedule: ReactNode
                if (s.type === 'web') {
                  schedule = (
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] tabular">
                        <span className="text-muted-foreground">每 {formatPollInterval(s.poll_interval_sec)}</span>
                        <span className="truncate text-faint">{formatNextFetch(s.next_fetch_at)}</span>
                      </div>
                      {progress !== null ? (
                        <Meter value={progress} height={3} tone={st.tone === 'ok' ? 'accent' : 'neutral'} />
                      ) : (
                        <div className="h-[3px] rounded-full bg-muted-strong" />
                      )}
                    </div>
                  )
                } else if (s.type === 'newsletter') {
                  schedule = (
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground [&_svg]:size-3.5">
                      <AppIcon icon={Mail01Icon} />
                      邮件简报
                    </span>
                  )
                } else if (s.type === 'push') {
                  schedule = (
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground [&_svg]:size-3.5">
                      <AppIcon icon={Share08Icon} />
                      推送通道
                    </span>
                  )
                }

                return (
                  <div key={s.id} className="px-4 py-3 transition-colors hover:bg-muted sm:px-5">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1.25fr)_56px_76px_150px_148px] lg:items-center lg:gap-4">
                      {/* Identity */}
                      <div className="order-1 min-w-0 lg:order-none">
                        <div className="flex min-w-0 items-center gap-2">
                          <span title={st.label} className="flex">
                            <StatusDot tone={st.tone} />
                          </span>
                          <h3 className="truncate text-[13px] font-semibold text-foreground" title={s.name}>
                            {s.name}
                          </h3>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1 pl-3.5">
                          {st.tone !== 'ok' && <Pill tone={st.tone}>{st.label}</Pill>}
                          {s.type === 'newsletter' && <Pill>邮件</Pill>}
                          {s.type === 'push' && <Pill>推送</Pill>}
                          {isImported && <Pill>导入</Pill>}
                          {s.translation?.enabled && (
                            <Pill tone="accent">
                              {s.translation.mode === 'translated_only' ? '译文' : '双语'} ·{' '}
                              {langLabel(s.translation.target_lang)}
                            </Pill>
                          )}
                          {s.full_text && <Pill>全文</Pill>}
                          {s.current_level && (
                            <span className="font-mono text-[10px] text-faint">{s.current_level}</span>
                          )}
                        </div>
                      </div>

                      {/* Address */}
                      <div className="order-3 col-span-2 min-w-0 pl-3.5 lg:order-none lg:col-span-1 lg:pl-0">
                        <div className="truncate font-mono text-xs text-muted-foreground" title={address}>
                          {address}
                        </div>
                        {address !== `/feeds/${s.slug}.xml` && (
                          <div className="mt-0.5 hidden truncate font-mono text-[10px] text-faint lg:block">
                            /feeds/{s.slug}.xml
                          </div>
                        )}
                      </div>

                      {/* Metrics — inline on mobile, own columns on desktop */}
                      <div className="order-4 col-span-2 flex items-center gap-x-4 pl-3.5 lg:contents">
                        <div className="text-xs text-foreground tabular lg:text-right">
                          <span className="font-semibold">{s.item_count}</span>
                          <span className="ml-1 text-faint lg:hidden">篇</span>
                        </div>
                        <div className="text-xs tabular lg:text-right">
                          {s.last_latency_ms ? (
                            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                              <StatusDot tone={latencyTone(s.last_latency_ms)} />
                              {s.last_latency_ms} ms
                            </span>
                          ) : (
                            <span className="text-faint">—</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 sm:max-w-56 lg:max-w-none">{schedule}</div>
                      </div>

                      {/* Actions */}
                      <div className="order-2 -mt-1 -mr-1.5 flex items-center gap-0.5 self-start lg:order-none lg:m-0 lg:justify-end lg:self-auto">
                        <IconButton aria-label="复制 RSS" size="sm" onClick={() => copyText(rssUrl, '已复制 RSS')}>
                          <AppIcon icon={Copy01Icon} />
                        </IconButton>
                        <IconButton aria-label="阅读" size="sm" onClick={() => onOpenReader(s)}>
                          <AppIcon icon={BookOpen01Icon} />
                        </IconButton>
                        {s.type === 'web' && (
                          <IconButton
                            aria-label="立即更新"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void triggerFetch(s)}
                          >
                            <AppIcon icon={RefreshIcon} className={isBusy ? 'spin' : undefined} />
                          </IconButton>
                        )}
                        {s.type === 'newsletter' && (
                          <IconButton
                            aria-label="测试收信"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void sendTestEmail(s)}
                          >
                            <AppIcon icon={Mail01Icon} />
                          </IconButton>
                        )}
                        {s.type === 'push' && (
                          <IconButton aria-label="接入参数" size="sm" onClick={() => setPushTarget(s)}>
                            <AppIcon icon={Share08Icon} />
                          </IconButton>
                        )}

                        <GlassDropdownMenu>
                          <GlassDropdownMenuTrigger asChild>
                            <IconButton aria-label="更多操作" size="sm">
                              <AppIcon icon={MoreHorizontalIcon} />
                            </IconButton>
                          </GlassDropdownMenuTrigger>
                          <GlassDropdownMenuContent className="border border-border-strong bg-surface/95 text-foreground shadow-xl backdrop-blur-xl dark:bg-neutral-900/95 dark:text-neutral-100">
                            <GlassDropdownMenuItem onSelect={() => setFormatsTarget(s)}>
                              更多格式（Atom / JSON）
                            </GlassDropdownMenuItem>
                            <GlassDropdownMenuItem onSelect={() => setSettingsTarget(s)}>
                              订阅与翻译设置
                            </GlassDropdownMenuItem>
                            {s.type === 'web' && (
                              <GlassDropdownMenuItem onSelect={() => setRecipeTarget(s)}>
                                规则编辑（v{s.recipe_version || 1}）
                              </GlassDropdownMenuItem>
                            )}
                            <GlassDropdownMenuSeparator />
                            <GlassDropdownMenuItem destructive onSelect={() => setDeleteTarget(s)}>
                              删除订阅
                            </GlassDropdownMenuItem>
                          </GlassDropdownMenuContent>
                        </GlassDropdownMenu>
                      </div>
                    </div>

                    {s.last_error && (
                      <InlineAlert
                        tone={s.last_status === 'auth_expired' ? 'warn' : 'err'}
                        className="mt-2.5 lg:ml-3.5"
                      >
                        <span className="font-mono text-[11px]">{s.last_error}</span>
                      </InlineAlert>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Footer */}
            <div className="hairline-t flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular [&_svg]:size-3.5">
                <AppIcon icon={ListViewIcon} className="text-faint" />
                第 {pageStart + 1}–{Math.min(pageStart + pageSize, filtered.length)} 项，共 {filtered.length} 项
              </span>
              {filtered.length > pageSize && (
                <nav aria-label="分页" className="flex items-center gap-1">
                  <IconButton
                    aria-label="上一页"
                    size="xs"
                    variant="outline"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <AppIcon icon={ArrowLeft01Icon} />
                  </IconButton>
                  {pageList(safePage, totalPages).map((p, idx) =>
                    p === 'gap' ? (
                      <span key={`gap-${idx}`} className="w-5 text-center text-xs text-faint">
                        …
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        aria-label={`第 ${p} 页`}
                        aria-current={p === safePage ? 'page' : undefined}
                        onClick={() => setPage(p)}
                        className={`h-7 min-w-7 rounded-[8px] px-2 text-xs font-medium tabular transition-colors ${
                          p === safePage
                            ? 'bg-foreground text-background'
                            : 'text-muted-foreground hover:bg-muted-strong hover:text-foreground'
                        }`}
                      >
                        {p}
                      </button>
                    ),
                  )}
                  <IconButton
                    aria-label="下一页"
                    size="xs"
                    variant="outline"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <AppIcon icon={ArrowRight01Icon} />
                  </IconButton>
                </nav>
              )}
            </div>
          </div>
        )}
      </Panel>

      {/* Modals */}
      <FormatsDialog
        open={Boolean(formatsTarget)}
        onOpenChange={(o) => !o && setFormatsTarget(null)}
        source={formatsTarget}
        publicURL={publicURL}
      />
      <PushInfoDialog
        open={Boolean(pushTarget)}
        onOpenChange={(o) => !o && setPushTarget(null)}
        source={pushTarget}
        publicURL={publicURL}
      />
      <SourceSettingsDialog
        open={Boolean(settingsTarget)}
        onOpenChange={(o) => !o && setSettingsTarget(null)}
        source={settingsTarget}
        translators={translators}
        onSaved={onRefresh}
      />
      <RecipeDialog
        open={Boolean(recipeTarget)}
        onOpenChange={(o) => !o && setRecipeTarget(null)}
        source={recipeTarget}
        onSaved={onRefresh}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`删除「${deleteTarget?.name || ''}」？`}
        description="订阅源与已收录条目将被永久删除，无法恢复。"
        confirmLabel="删除"
        onConfirm={confirmDelete}
      />
    </div>
  )
}
