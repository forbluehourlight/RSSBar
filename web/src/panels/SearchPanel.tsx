import { useMemo, useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { toast } from '@/components/liquid-glass/glass-toast'
import { AppIcon, RefreshIcon, Search01Icon } from '@/components/Icons'
import { EmptyState, GLASS, Panel, PanelHeader, Pill, PreviewCard, StatusDot } from '@/components/ui'
import { api, formatRelTime } from '@/lib/api'
import type { FetchLog, PreviewItem } from '@/lib/types'

interface SearchPanelProps {
  logs: FetchLog[]
  onRefreshLogs: () => Promise<void>
  onOpenItem: (item: PreviewItem) => void
}

export function SearchPanel({ logs, onRefreshLogs, onOpenItem }: SearchPanelProps) {
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [results, setResults] = useState<PreviewItem[] | null>(null)
  const [logFilter, setLogFilter] = useState<'all' | 'new' | 'err'>('all')

  const runSearch = async () => {
    const q = query.trim()
    if (!q) {
      toast.warning('请输入搜索关键词')
      return
    }
    setSearching(true)
    try {
      const res = await api<{ items?: PreviewItem[] }>(
        `/api/v1/search?q=${encodeURIComponent(q)}&limit=24`,
      )
      setResults(res.items || [])
    } catch (err) {
      toast.error((err as Error).message || '检索失败')
    } finally {
      setSearching(false)
    }
  }

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (logFilter === 'new') return (l.items_new ?? 0) > 0
      if (logFilter === 'err') return l.status === 'error' || l.status === 'auth_expired'
      return true
    })
  }, [logs, logFilter])

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Full-Text Search */}
      <Panel className="space-y-4 lg:col-span-6">
        <PanelHeader title="全文检索" subtitle="基于本地 SQLite FTS5 秒级搜索历史文章" />

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void runSearch()
          }}
          className="flex items-center gap-2"
        >
          <GlassInput
            size="md"
            value={query}
            onValueChange={setQuery}
            start={<AppIcon icon={Search01Icon} />}
            placeholder="输入标题、正文或关键词"
            clearLabel="清空"
            className="min-w-0 flex-1"
          />
          <GlassButton
            type="submit"
            size="md"
            material="tinted"
            className={GLASS.primary}
            disabled={searching}
          >
            {searching ? '搜索中…' : '搜索'}
          </GlassButton>
        </form>

        {results === null ? (
          <EmptyState title="输入关键词开始检索" hint="点击检索结果可直接阅读全文。" />
        ) : results.length === 0 ? (
          <EmptyState title="未找到匹配文章" hint="换个关键词试试。" />
        ) : (
          <div className="space-y-2.5">
            {results.map((item, idx) => (
              <PreviewCard
                key={`${item.canonical_url || item.title}-${idx}`}
                item={item}
                onClick={() => onOpenItem(item)}
              />
            ))}
          </div>
        )}
      </Panel>

      {/* Right: Activity Logs */}
      <Panel className="space-y-4 lg:col-span-6">
        <PanelHeader
          title="抓取动态"
          action={
            <GlassButton
              size="sm"
              material="tinted"
              className={GLASS.subtle}
              aria-label="刷新日志"
              icon={<AppIcon icon={RefreshIcon} />}
              onClick={() => void onRefreshLogs()}
            />
          }
        />

        <GlassTabs
          aria-label="日志筛选"
          size="sm"
          value={logFilter}
          onValueChange={setLogFilter}
          options={[
            { value: 'all', label: `全部 (${logs.length})` },
            { value: 'new', label: '有更新' },
            { value: 'err', label: '异常' },
          ]}
        />

        {filteredLogs.length === 0 ? (
          <EmptyState title="暂无记录" />
        ) : (
          <div className="max-h-[540px] space-y-2 overflow-y-auto thin-scroll pr-1">
            {filteredLogs.map((l, idx) => {
              const isErr = l.status === 'error' || l.status === 'auth_expired'
              const is304 = l.status === 'not_modified'
              const tone = isErr ? 'err' : is304 ? 'neutral' : 'ok'
              const statusText =
                l.status === 'auth_expired'
                  ? '需重登'
                  : l.status === 'error'
                    ? '异常'
                    : is304
                      ? '304 命中'
                      : '成功'

              return (
                <div
                  key={`${l.source_id}-${l.created_at}-${idx}`}
                  className="space-y-1 rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <StatusDot tone={tone} />
                      <span className="truncate font-medium text-foreground">
                        {l.source_name || l.source_id.slice(0, 8)}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {l.level && <Pill>{l.level}</Pill>}
                      <Pill tone={tone}>{statusText}</Pill>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>
                      {is304
                        ? '内容未变更'
                        : isErr
                          ? '抓取失败'
                          : `识别 ${l.items_found ?? 0} · 新增 ${l.items_new ?? 0}`}
                    </span>
                    <span className="text-faint">
                      {l.latency_ms ? `${l.latency_ms}ms · ` : ''}
                      {formatRelTime(l.created_at)}
                    </span>
                  </div>
                  {l.error_msg && (
                    <div className="truncate text-[11px] text-rose-600 dark:text-rose-400" title={l.error_msg}>
                      {l.error_msg}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Panel>
    </div>
  )
}
