import { useEffect, useMemo, useState } from 'react'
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
  Mail01Icon,
  MoreHorizontalIcon,
  PlusSignIcon,
  RefreshIcon,
  Search01Icon,
  Share08Icon,
} from '@/components/Icons'
import {
  ConfirmDialog,
  FormatsDialog,
  PushInfoDialog,
  RecipeDialog,
  SourceSettingsDialog,
} from '@/components/GlobalModals'
import { EmptyState, GLASS, Panel, Pill, QuietButton, SelectField, StatusDot, TextInput } from '@/components/ui'
import {
  api,
  copyText,
  formatNextFetch,
  formatPollInterval,
  langLabel,
} from '@/lib/api'
import type { Source, Translator } from '@/lib/types'

type SourceFilter = 'all' | 'ok' | 'attention' | 'imported' | 'optimized' | 'special'

const OPTIMIZED_RE = /(x\.com|twitter\.com|wechat:\/\/|mp\.weixin\.qq\.com|xiaohongshu\.com|zhihu\.com|bsky\.app)/i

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
    return sources.filter((s) => {
      const isAttn = s.last_status === 'error' || s.last_status === 'auth_expired' || !s.enabled
      if (filter === 'ok' && isAttn) return false
      if (filter === 'attention' && !isAttn) return false
      if (filter === 'imported' && !(s.tags || []).includes('imported-rss')) return false
      if (filter === 'optimized' && !OPTIMIZED_RE.test(s.url || '')) return false
      if (filter === 'special' && s.type !== 'newsletter' && s.type !== 'push') return false

      if (debouncedQuery) {
        const hay = `${s.name} ${s.url || ''} ${s.slug} ${s.inbound_address || ''}`.toLowerCase()
        if (!hay.includes(debouncedQuery)) return false
      }
      return true
    })
  }, [sources, filter, debouncedQuery])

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

  const statusMeta = (s: Source): { label: string; tone: 'ok' | 'warn' | 'err' | 'neutral' } => {
    if (!s.enabled) return { label: '已暂停', tone: 'neutral' }
    if (s.last_status === 'auth_expired') return { label: '需重登', tone: 'warn' }
    if (s.last_status === 'error') return { label: '异常', tone: 'err' }
    return { label: '正常', tone: 'ok' }
  }

  return (
    <div className="space-y-4">
      <Panel className="overflow-hidden p-0">
        {/* Clean Toolbar */}
        <div className="space-y-3 border-b border-border p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <TextInput
                size="sm"
                value={query}
                onValueChange={setQuery}
                start={<AppIcon icon={Search01Icon} />}
                placeholder="筛选名称、链接或路径…"
                wrapperClassName="w-full sm:w-72"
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
                className="w-24"
              />
            </div>

            <div className="flex items-center gap-2">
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
              <QuietButton aria-label="刷新列表" size="sm" onClick={() => void onRefresh()}>
                <AppIcon icon={RefreshIcon} />
              </QuietButton>
            </div>
          </div>

          <div className="max-w-full overflow-x-auto no-scrollbar py-0.5">
            <GlassTabs
              aria-label="订阅分组筛选"
              size="sm"
              value={filter}
              onValueChange={setFilter}
              options={[
                { value: 'all', label: `全部 ${sources.length}` },
                { value: 'ok', label: '正常' },
                { value: 'attention', label: '待处理' },
                { value: 'imported', label: '导入' },
                { value: 'optimized', label: '平台' },
                { value: 'special', label: '通道' },
              ]}
            />
          </div>
        </div>

        {/* Clean Hairline Subscription Rows */}
        {filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title={sources.length === 0 ? '暂无订阅源' : '没有匹配的订阅'}
              hint={sources.length === 0 ? '在「总览」粘贴任意网址或导入外部 RSS 开始使用。' : '尝试更换筛选条件或关键词。'}
              action={
                sources.length === 0 ? (
                  <GlassButton
                    aria-label="导入 RSS"
                    size="sm"
                    material="tinted"
                    className={GLASS.primary}
                    onClick={onJumpImport}
                  >
                    导入 RSS
                  </GlassButton>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div>
            <div className="divide-y divide-border">
              {pageItems.map((s) => {
                const st = statusMeta(s)
                const rssUrl = `${base}/feeds/${s.slug}.xml`
                const isImported = (s.tags || []).includes('imported-rss')
                const isBusy = busyId === s.id

                return (
                  <div
                    key={s.id}
                    className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30 lg:flex-row lg:items-center lg:justify-between"
                  >
                    {/* Identity & Telemetry */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusDot tone={st.tone} />
                        <h3 className="truncate text-[14px] font-semibold text-foreground">{s.name}</h3>
                        <Pill tone={st.tone}>{st.label}</Pill>
                        {isImported && <Pill tone="neutral">导入</Pill>}
                        {s.translation?.enabled && (
                          <Pill tone="accent">
                            {s.translation.mode === 'translated_only' ? '译文' : '双语'} ·{' '}
                            {langLabel(s.translation.target_lang)}
                          </Pill>
                        )}
                        {s.full_text && <Pill tone="neutral">全文</Pill>}
                      </div>

                      <div className="truncate font-mono text-xs text-muted-foreground">
                        {s.inbound_address || s.url || `/feeds/${s.slug}.xml`}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-faint">
                        <span>{s.item_count} 篇</span>
                        {s.current_level && <span>{s.current_level}</span>}
                        {s.last_latency_ms ? <span>{s.last_latency_ms} ms</span> : null}
                        {s.type === 'web' && (
                          <>
                            <span>每 {formatPollInterval(s.poll_interval_sec)}</span>
                            <span>下次 {formatNextFetch(s.next_fetch_at)}</span>
                          </>
                        )}
                        {s.type === 'newsletter' && <span>邮件简报</span>}
                        {s.type === 'push' && <span>推送通道</span>}
                      </div>

                      {s.last_error && (
                        <div className="rounded-lg border border-rose-500/20 bg-rose-500/8 px-2.5 py-1.5 text-xs text-rose-700 dark:text-rose-300">
                          {s.last_error}
                        </div>
                      )}
                    </div>

                    {/* Clean Quiet Row Actions + Sleek GlassDropdownMenu */}
                    <div className="flex shrink-0 items-center gap-1.5">
                      <QuietButton size="xs" onClick={() => copyText(rssUrl, '已复制 RSS')}>
                        <AppIcon icon={Copy01Icon} />
                        <span>复制</span>
                      </QuietButton>
                      <QuietButton size="xs" onClick={() => onOpenReader(s)}>
                        <AppIcon icon={BookOpen01Icon} />
                        <span>阅读</span>
                      </QuietButton>
                      {s.type === 'web' && (
                        <QuietButton
                          size="xs"
                          aria-label="立即更新"
                          title="立即更新"
                          disabled={isBusy}
                          onClick={() => void triggerFetch(s)}
                        >
                          <AppIcon icon={RefreshIcon} />
                        </QuietButton>
                      )}
                      {s.type === 'newsletter' && (
                        <QuietButton
                          size="xs"
                          aria-label="测试收信"
                          title="测试收信"
                          disabled={isBusy}
                          onClick={() => void sendTestEmail(s)}
                        >
                          <AppIcon icon={Mail01Icon} />
                        </QuietButton>
                      )}
                      {s.type === 'push' && (
                        <QuietButton
                          size="xs"
                          aria-label="接入参数"
                          title="接入参数"
                          onClick={() => setPushTarget(s)}
                        >
                          <AppIcon icon={Share08Icon} />
                        </QuietButton>
                      )}

                      <GlassDropdownMenu>
                        <GlassDropdownMenuTrigger asChild>
                          <QuietButton size="xs" aria-label="更多操作">
                            <AppIcon icon={MoreHorizontalIcon} />
                          </QuietButton>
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
                )
              })}
            </div>

            {filtered.length > pageSize && (
              <div className="flex items-center justify-between gap-2 border-t border-border bg-background/50 px-4 py-2.5 text-xs text-muted-foreground">
                <span>
                  第 {pageStart + 1}–{Math.min(pageStart + pageSize, filtered.length)} 项，共 {filtered.length} 项
                </span>
                <div className="flex items-center gap-1.5">
                  <QuietButton
                    size="xs"
                    disabled={safePage <= 1}
                    aria-label="上一页"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <AppIcon icon={ArrowLeft01Icon} />
                  </QuietButton>
                  <span className="px-2 font-mono text-[11px]">
                    {safePage} / {totalPages}
                  </span>
                  <QuietButton
                    size="xs"
                    disabled={safePage >= totalPages}
                    aria-label="下一页"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <AppIcon icon={ArrowRight01Icon} />
                  </QuietButton>
                </div>
              </div>
            )}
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
