import { useState } from 'react'
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
} from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  ArrowUpRight01Icon,
  Copy01Icon,
  Delete02Icon,
  RefreshIcon,
} from '@/components/Icons'
import { ConfirmDialog } from '@/components/GlobalModals'
import { EmptyState, FieldRow, GLASS, Panel, PanelHeader, Pill } from '@/components/ui'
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

export function CollectionsPanel({ sources, vfeeds, publicURL, onRefresh }: CollectionsPanelProps) {
  const [name, setName] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [includeText, setIncludeText] = useState('')
  const [excludeText, setExcludeText] = useState('')
  const [creating, setCreating] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<VirtualFeed | null>(null)

  const base = (publicURL || location.origin).replace(/\/$/, '')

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

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Create Virtual Feed */}
      <Panel className="space-y-4 lg:col-span-5">
        <PanelHeader title="新建精选合集" subtitle="多源聚合、去重并按关键词过滤" />

        <FieldRow label="合集名称">
          <GlassInput
            size="md"
            value={name}
            onValueChange={setName}
            placeholder="如 AI 每日精选"
            clearLabel="清空"
            className="w-full"
          />
        </FieldRow>

        <FieldRow label="包含订阅源" hint={selectedIds.size > 0 ? `已选 ${selectedIds.size}` : '不选则汇总全部'}>
          <div className="max-h-48 space-y-1.5 overflow-y-auto thin-scroll rounded-xl border border-border bg-background/60 p-2.5">
            {sources.length === 0 ? (
              <div className="py-4 text-center text-xs text-muted-foreground">暂无订阅源</div>
            ) : (
              sources.map((s) => {
                const checked = selectedIds.has(s.id)
                return (
                  <div key={s.id} className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-muted/60">
                    <Checkbox
                      size="sm"
                      label={s.name}
                      checked={checked}
                      onChange={(next) => {
                        setSelectedIds((prev) => {
                          const copy = new Set(prev)
                          if (next) copy.add(s.id)
                          else copy.delete(s.id)
                          return copy
                        })
                      }}
                    />
                  </div>
                )
              })
            )}
          </div>
        </FieldRow>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldRow label="包含关键词" hint="逗号分隔">
            <GlassInput
              size="md"
              value={includeText}
              onValueChange={setIncludeText}
              placeholder="如 AI, LLM, Agent"
              className="w-full"
            />
          </FieldRow>
          <FieldRow label="排除关键词" hint="逗号分隔">
            <GlassInput
              size="md"
              value={excludeText}
              onValueChange={setExcludeText}
              placeholder="如 广告, 招聘"
              className="w-full"
            />
          </FieldRow>
        </div>

        <GlassButton
          aria-label="生成合集 RSS"
          size="md"
          material="tinted"
          className={`w-full ${GLASS.primary}`}
          disabled={creating}
          onClick={createFeed}
        >
          {creating ? '生成中…' : '生成合集 RSS'}
        </GlassButton>
      </Panel>

      {/* Right: Saved Collections */}
      <Panel className="space-y-4 lg:col-span-7">
        <PanelHeader
          title={`我的合集 (${vfeeds.length})`}
          action={
            <GlassButton
              size="sm"
              material="tinted"
              className={GLASS.subtle}
              aria-label="刷新合集"
              icon={<AppIcon icon={RefreshIcon} />}
              onClick={() => void onRefresh()}
            />
          }
        />

        {vfeeds.length === 0 ? (
          <EmptyState title="暂无精选合集" hint="在左侧选择订阅源和关键词，合并输出一条精炼的 RSS 流。" />
        ) : (
          <div className="space-y-2.5">
            {vfeeds.map((vf) => {
              const rssUrl = `${base}/vfeeds/${vf.slug}.xml`
              const srcCount = vf.source_ids?.length || 0
              return (
                <div
                  key={vf.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-background/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">{vf.name}</span>
                      <Pill>{srcCount > 0 ? `${srcCount} 个源` : '全部订阅'}</Pill>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(vf.include_keywords || []).map((k) => (
                        <Pill key={`+${k}`} tone="ok">
                          + {k}
                        </Pill>
                      ))}
                      {(vf.exclude_keywords || []).map((k) => (
                        <Pill key={`-${k}`} tone="err">
                          - {k}
                        </Pill>
                      ))}
                    </div>
                  </div>

                  <GlassButtonGroup aria-label={`${vf.name} 操作`} size="sm" className={GLASS.group}>
                    <GlassButtonGroupItem onClick={() => copyText(rssUrl, '已复制合集 RSS')}>
                      <AppIcon icon={Copy01Icon} />
                      <span>复制</span>
                    </GlassButtonGroupItem>
                    <GlassButtonGroupSeparator />
                    <GlassButtonGroupItem
                      aria-label="打开预览"
                      onClick={() => window.open(rssUrl, '_blank', 'noopener,noreferrer')}
                    >
                      <AppIcon icon={ArrowUpRight01Icon} />
                    </GlassButtonGroupItem>
                    <GlassButtonGroupSeparator />
                    <GlassButtonGroupItem aria-label="删除合集" onClick={() => setDeleteTarget(vf)}>
                      <AppIcon icon={Delete02Icon} />
                    </GlassButtonGroupItem>
                  </GlassButtonGroup>
                </div>
              )
            })}
          </div>
        )}
      </Panel>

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
