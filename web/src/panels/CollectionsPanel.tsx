import { useMemo, useState } from 'react'
import { GlassButton } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  ArrowUpRight01Icon,
  Delete02Icon,
  FilterIcon,
  Layers01Icon,
  PlusSignIcon,
  RefreshIcon,
  RssIcon,
} from '@/components/Icons'
import { ConfirmDialog } from '@/components/GlobalModals'
import {
  Collapse,
  CopyField,
  EmptyState,
  FieldRow,
  GLASS,
  IconButton,
  Meter,
  PageHeader,
  Pill,
  QuietButton,
  Ring,
  Section,
  StatTile,
  StatusDot,
  TextInput,
  type Tone,
} from '@/components/ui'
import { api, copyText } from '@/lib/api'
import type { Source, VirtualFeed } from '@/lib/types'

interface CollectionsPanelProps {
  sources: Source[]
  vfeeds: VirtualFeed[]
  publicURL: string
  onRefresh: () => Promise<void>
}

function splitKeywords(raw: string): string[] {
  return raw
    .split(/[,，\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

const sourceTone = (s: Source): Tone => {
  if (!s.enabled) return 'neutral'
  if (s.last_status === 'auth_expired') return 'warn'
  if (s.last_status === 'error') return 'err'
  return 'ok'
}

const MAX_CHIPS = 6

export function CollectionsPanel({ sources, vfeeds, publicURL, onRefresh }: CollectionsPanelProps) {
  const [name, setName] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [includeText, setIncludeText] = useState('')
  const [excludeText, setExcludeText] = useState('')
  const [creating, setCreating] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<VirtualFeed | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const base = (publicURL || location.origin).replace(/\/$/, '')

  const sourceById = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources])
  const includePreview = splitKeywords(includeText)
  const excludePreview = splitKeywords(excludeText)

  const summary = useMemo(() => {
    const covered = new Set<string>()
    let coversAll = false
    let inc = 0
    let exc = 0
    for (const vf of vfeeds) {
      const ids = vf.source_ids || []
      if (ids.length === 0) coversAll = true
      ids.forEach((id) => covered.add(id))
      inc += vf.include_keywords?.length || 0
      exc += vf.exclude_keywords?.length || 0
    }
    const coveredCount = coversAll ? sources.length : sources.filter((s) => covered.has(s.id)).length
    const healthy = sources.filter((s) => sourceTone(s) === 'ok').length
    return { coveredCount, inc, exc, healthy }
  }, [vfeeds, sources])
  const coverPct = sources.length ? Math.round((summary.coveredCount / sources.length) * 100) : 0

  const createFeed = async () => {
    if (!name.trim()) {
      toast.warning('请填写合集名称')
      return
    }
    setCreating(true)
    try {
      const res = await api<{ feed_urls?: { rss?: string } }>('/api/v1/vfeeds', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          source_ids: Array.from(selectedIds),
          include_keywords: splitKeywords(includeText),
          exclude_keywords: splitKeywords(excludeText),
          deduplicate: true,
          max_items: 50,
        }),
      })
      setName('')
      setSelectedIds(new Set())
      setIncludeText('')
      setExcludeText('')
      if (res.feed_urls?.rss) await copyText(res.feed_urls.rss, '已生成合集并复制 RSS')
      else toast.success('已生成精选合集')
      await onRefresh()
    } catch (err) {
      toast.error((err as Error).message || '创建失败')
    } finally {
      setCreating(false)
    }
  }

  const deleteFeed = async () => {
    if (!deleteTarget) return
    await api(`/api/v1/vfeeds/${deleteTarget.id}`, { method: 'DELETE' })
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

  const toggleSource = (id: string, next: boolean) => {
    setSelectedIds((prev) => {
      const copy = new Set(prev)
      if (next) copy.add(id)
      else copy.delete(id)
      return copy
    })
  }

  const selectedSources = sources.filter((s) => selectedIds.has(s.id))

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<AppIcon icon={Layers01Icon} />}
        title="合集"
        description="把多个订阅聚合、去重，并按关键词过滤，输出一条精炼的 RSS。"
        meta={vfeeds.length > 0 ? <Pill>{vfeeds.length} 个合集</Pill> : undefined}
        actions={
          <IconButton aria-label="刷新合集" size="sm" variant="outline" disabled={refreshing} onClick={() => void refreshList()}>
            <AppIcon icon={RefreshIcon} className={refreshing ? 'spin' : undefined} />
          </IconButton>
        }
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatTile i={0} label="精选合集" value={vfeeds.length} unit="个" icon={<AppIcon icon={Layers01Icon} />} hint="每条最多输出 50 篇" />
        <StatTile
          i={1}
          label="可聚合订阅源"
          value={sources.length}
          icon={<AppIcon icon={RssIcon} />}
          hint={`${summary.healthy} 个运行正常`}
        />
        <StatTile
          i={2}
          label="已覆盖订阅源"
          value={summary.coveredCount}
          hint={`占全部 ${coverPct}%`}
          visual={<Ring value={coverPct} size={40} stroke={5} tone="accent" />}
        />
        <StatTile
          i={3}
          label="关键词规则"
          value={summary.inc + summary.exc}
          icon={<AppIcon icon={FilterIcon} />}
          hint={`包含 ${summary.inc} · 排除 ${summary.exc}`}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-5">
        {/* Create */}
        <Section
          i={4}
          icon={<AppIcon icon={PlusSignIcon} />}
          title="新建精选合集"
          subtitle="多源聚合、去重并按关键词过滤"
          bodyClassName="space-y-4"
        >
          <FieldRow label="合集名称">
            <TextInput value={name} onValueChange={setName} placeholder="如 AI 每日精选" />
          </FieldRow>

          <FieldRow label="包含订阅源" hint={selectedIds.size > 0 ? `已选 ${selectedIds.size} / ${sources.length}` : '不选则汇总全部'}>
            <div className="surface-inset overflow-hidden rounded-[14px]">
              {sources.length > 0 && (
                <div className="hairline-b flex items-center justify-between gap-2 px-3 py-1.5">
                  <Meter value={selectedIds.size} max={sources.length || 1} height={3} className="max-w-[120px]" />
                  <div className="flex items-center gap-1">
                    <QuietButton
                      variant="ghost"
                      size="xs"
                      disabled={selectedIds.size === sources.length}
                      onClick={() => setSelectedIds(new Set(sources.map((s) => s.id)))}
                    >
                      全选
                    </QuietButton>
                    <QuietButton
                      variant="ghost"
                      size="xs"
                      disabled={selectedIds.size === 0}
                      onClick={() => setSelectedIds(new Set())}
                    >
                      清空
                    </QuietButton>
                  </div>
                </div>
              )}
              <div className="thin-scroll max-h-56 space-y-0.5 overflow-y-auto p-1.5">
                {sources.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">暂无订阅源</div>
                ) : (
                  sources.map((s) => (
                    <div
                      key={s.id}
                      className="flex min-h-9 items-center justify-between gap-2 rounded-[10px] px-2 transition-colors hover:bg-muted-strong"
                    >
                      <Checkbox
                        size="sm"
                        label={s.name}
                        checked={selectedIds.has(s.id)}
                        onChange={(next) => toggleSource(s.id, next)}
                      />
                      <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-faint tabular">
                        {s.item_count}
                        <StatusDot tone={sourceTone(s)} />
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
            <Collapse open={selectedSources.length > 0}>
              <div className="flex flex-wrap gap-1.5 pt-2">
                {selectedSources.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`移除 ${s.name}`}
                    onClick={() => toggleSource(s.id, false)}
                    className="anim-pop inline-flex h-6 max-w-[180px] items-center gap-1.5 rounded-full border border-border bg-surface/60 pr-1.5 pl-2 text-[11px] font-medium text-foreground transition-colors hover:border-border-strong"
                  >
                    <StatusDot tone={sourceTone(s)} />
                    <span className="truncate">{s.name}</span>
                    <span className="text-faint">×</span>
                  </button>
                ))}
              </div>
            </Collapse>
          </FieldRow>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <FieldRow label="包含关键词" hint="逗号分隔">
              <TextInput value={includeText} onValueChange={setIncludeText} placeholder="如 AI, LLM, Agent" />
            </FieldRow>
            <FieldRow label="排除关键词" hint="逗号分隔">
              <TextInput value={excludeText} onValueChange={setExcludeText} placeholder="如 广告, 招聘" />
            </FieldRow>
          </div>
          <Collapse open={includePreview.length + excludePreview.length > 0}>
            <div className="flex flex-wrap gap-1.5">
              {includePreview.map((k, idx) => (
                <Pill key={`+${k}-${idx}`} tone="ok">
                  + {k}
                </Pill>
              ))}
              {excludePreview.map((k, idx) => (
                <Pill key={`-${k}-${idx}`} tone="err">
                  − {k}
                </Pill>
              ))}
            </div>
          </Collapse>

          <div className="hairline-t flex items-center justify-between gap-3 pt-4">
            <span className="text-[11px] text-faint">自动去重 · 保留最新 50 篇</span>
            <GlassButton
              aria-label="生成合集 RSS"
              size="sm"
              material="tinted"
              className={GLASS.primary}
              disabled={creating}
              onClick={createFeed}
            >
              {creating ? '生成中…' : '生成合集 RSS'}
            </GlassButton>
          </div>
        </Section>

        {/* Saved collections */}
        <Section
          i={5}
          icon={<AppIcon icon={Layers01Icon} />}
          title="我的合集"
          subtitle={vfeeds.length > 0 ? `${vfeeds.length} 条虚拟订阅` : '尚未创建'}
          flush
        >
          {vfeeds.length === 0 ? (
            <div className="p-4 sm:p-5">
              <EmptyState
                icon={<AppIcon icon={Layers01Icon} />}
                title="暂无精选合集"
                hint="在左侧选择订阅源和关键词，合并输出一条精炼的 RSS 流。"
              />
            </div>
          ) : (
            <div className="stagger divide-y divide-border">
              {vfeeds.map((vf) => {
                const rssUrl = `${base}/vfeeds/${vf.slug}.xml`
                const ids = vf.source_ids || []
                const srcCount = ids.length
                const members = ids.map((id) => sourceById.get(id)).filter((s): s is Source => Boolean(s))
                const missing = srcCount - members.length
                const memberItems = (srcCount > 0 ? members : sources).reduce((a, s) => a + (s.item_count || 0), 0)
                const inc = vf.include_keywords || []
                const exc = vf.exclude_keywords || []
                return (
                  <div key={vf.id} className="space-y-3 px-4 py-4 transition-colors hover:bg-muted sm:px-5">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-accent [&_svg]:size-4">
                          <AppIcon icon={Layers01Icon} />
                        </span>
                        <div className="min-w-0">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-[14px] font-semibold text-foreground">{vf.name}</span>
                            <Pill tone={srcCount > 0 ? 'neutral' : 'accent'}>
                              {srcCount > 0 ? `${srcCount} 个源` : '全部订阅'}
                            </Pill>
                          </div>
                          <div className="mt-0.5 text-[11px] text-faint tabular">
                            /vfeeds/{vf.slug}.xml · 源内共 {memberItems.toLocaleString()} 篇
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <IconButton
                          aria-label="打开预览"
                          size="sm"
                          onClick={() => window.open(rssUrl, '_blank', 'noopener,noreferrer')}
                        >
                          <AppIcon icon={ArrowUpRight01Icon} />
                        </IconButton>
                        <IconButton aria-label="删除合集" size="sm" variant="danger" onClick={() => setDeleteTarget(vf)}>
                          <AppIcon icon={Delete02Icon} />
                        </IconButton>
                      </div>
                    </div>

                    {/* Body */}
                    <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-end">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {srcCount === 0 ? (
                            <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-dashed border-border-strong px-2.5 text-[11px] text-muted-foreground">
                              汇总全部 {sources.length} 个订阅源
                            </span>
                          ) : (
                            <>
                              {members.slice(0, MAX_CHIPS).map((s) => (
                                <span
                                  key={s.id}
                                  title={s.name}
                                  className="inline-flex h-6 max-w-[160px] items-center gap-1.5 rounded-full border border-border bg-surface/60 px-2 text-[11px] font-medium text-foreground"
                                >
                                  <StatusDot tone={sourceTone(s)} />
                                  <span className="truncate">{s.name}</span>
                                </span>
                              ))}
                              {members.length > MAX_CHIPS && (
                                <span className="inline-flex h-6 items-center rounded-full bg-muted-strong px-2 text-[11px] font-medium text-muted-foreground tabular">
                                  +{members.length - MAX_CHIPS}
                                </span>
                              )}
                              {missing > 0 && <Pill tone="warn">{missing} 个源已删除</Pill>}
                            </>
                          )}
                        </div>
                        {inc.length || exc.length ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {inc.map((k) => (
                              <Pill key={`+${k}`} tone="ok">
                                + {k}
                              </Pill>
                            ))}
                            {exc.map((k) => (
                              <Pill key={`-${k}`} tone="err">
                                - {k}
                              </Pill>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[11px] text-faint">无关键词过滤</div>
                        )}
                      </div>
                      <CopyField value={rssUrl} copyLabel="已复制合集 RSS" />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`删除合集「${deleteTarget?.name || ''}」？`}
        description="不会删除原始订阅源。"
        confirmLabel="删除"
        onConfirm={deleteFeed}
      />
    </div>
  )
}
