import { useEffect, useMemo, useState } from 'react'
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassTabs,
} from '@/components/liquid-glass'
import {
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuSeparator,
  GlassDropdownMenuTrigger,
} from '@/components/liquid-glass/glass-dropdown-menu'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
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
import { EmptyState, GLASS, Panel, Pill, StatusDot } from '@/components/ui'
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
  const [busyId, setBusyId] = useState<string | null>(null)
  const [, setTick] = useState(0)

  // Modal targets
  const [formatsTarget, setFormatsTarget] = useState<Source | null>(null)
  const [pushTarget, setPushTarget] = useState<Source | null>(null)
  const [settingsTarget, setSettingsTarget] = useState<Source | null>(null)
  const [recipeTarget, setRecipeTarget] = useState<Source | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Source | null>(null)

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query.trim().toLowerCase()), 120)
    return () => window.clearTimeout(t)
  }, [query])

  // Refresh relative next-fetch countdown every 30s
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
      {/* Unified Toolbar */}
      <Panel className="space-y-3 p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <GlassInput
            size="md"
            value={query}
            onValueChange={setQuery}
            start={<AppIcon icon={Search01Icon} />}
            placeholder="筛选名称、链接或路径"
            clearLabel="清空"
            className="w-full sm:max-w-sm"
          />
          <GlassButtonGroup aria-label="订阅列表操作" size="md" className={GLASS.group}>
            <GlassButtonGroupItem onClick={onJumpImport}>
              <AppIcon icon={PlusSignIcon} />
              <span>导入 RSS</span>
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem aria-label="刷新列表" onClick={() => void onRefresh()}>
              <AppIcon icon={RefreshIcon} />
            </GlassButtonGroupItem>
          </GlassButtonGroup>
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
      </Panel>

      {/* Subscriptions List */}
      {filtered.length === 0 ? (
        <EmptyState
          title={sources.length === 0 ? '暂无订阅源' : '没有匹配的订阅'}
          hint={sources.length === 0 ? '在「总览」粘贴任意网址或导入外部 RSS 开始使用。' : '尝试更换筛选条件或关键词。'}
          action={
            sources.length === 0 ? (
              <GlassButton size="md" material="tinted" className={GLASS.primary} onClick={onJumpImport}>
                导入 RSS
              </GlassButton>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((s) => {
            const st = statusMeta(s)
            const rssUrl = `${base}/feeds/${s.slug}.xml`
            const isImported = (s.tags || []).includes('imported-rss')
            const isBusy = busyId === s.id

            return (
              <Panel key={s.id} className="p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  {/* Left: Identity & Telemetry */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusDot tone={st.tone} />
                      <h3 className="truncate text-[15px] font-semibold text-foreground">{s.name}</h3>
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

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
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

                  {/* Right: Orderly Single GlassButtonGroup + Overflow Dropdown */}
                  <div className="flex shrink-0 items-center">
                    <GlassDropdownMenu>
                      <GlassButtonGroup aria-label={`${s.name} 操作`} size="sm" className={GLASS.group}>
                        <GlassButtonGroupItem onClick={() => copyText(rssUrl, '已复制 RSS')}>
                          <AppIcon icon={Copy01Icon} />
                          <span>复制</span>
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem onClick={() => onOpenReader(s)}>
                          <AppIcon icon={BookOpen01Icon} />
                          <span>阅读</span>
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        {s.type === 'web' && (
                          <GlassButtonGroupItem
                            aria-label="立即更新"
                            disabled={isBusy}
                            onClick={() => void triggerFetch(s)}
                          >
                            <AppIcon icon={RefreshIcon} />
                          </GlassButtonGroupItem>
                        )}
                        {s.type === 'newsletter' && (
                          <GlassButtonGroupItem
                            aria-label="测试收信"
                            disabled={isBusy}
                            onClick={() => void sendTestEmail(s)}
                          >
                            <AppIcon icon={Mail01Icon} />
                          </GlassButtonGroupItem>
                        )}
                        {s.type === 'push' && (
                          <GlassButtonGroupItem aria-label="接入参数" onClick={() => setPushTarget(s)}>
                            <AppIcon icon={Share08Icon} />
                          </GlassButtonGroupItem>
                        )}
                        <GlassButtonGroupSeparator />
                        <GlassDropdownMenuTrigger asChild>
                          <GlassButtonGroupItem aria-label="更多操作">
                            <AppIcon icon={MoreHorizontalIcon} />
                          </GlassButtonGroupItem>
                        </GlassDropdownMenuTrigger>
                      </GlassButtonGroup>

                      <GlassDropdownMenuContent>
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
              </Panel>
            )
          })}
        </div>
      )}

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
