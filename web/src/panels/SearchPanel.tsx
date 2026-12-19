import { useMemo, useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  Activity01Icon,
  Alert02Icon,
  AppIcon,
  CheckmarkCircle02Icon,
  Database01Icon,
  RefreshIcon,
  Search01Icon,
  Timer01Icon,
} from '@/components/Icons'
import {
  EmptyState,
  GLASS,
  Meter,
  PageHeader,
  Pill,
  PreviewCard,
  QuietButton,
  Ring,
  Section,
  Skeleton,
  Sparkline,
  StatTile,
  StatusDot,
  TextInput,
  type Tone,
} from '@/components/ui'
import { api, formatRelTime } from '@/lib/api'
import type { FetchLog, PreviewItem } from '@/lib/types'

interface SearchPanelProps {
  logs: FetchLog[]
  onRefreshLogs: () => Promise<void>
  onOpenItem: (item: PreviewItem) => void
}

const isErrLog = (l: FetchLog) => l.status === 'error' || l.status === 'auth_expired'

const fmtLatency = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(ms >= 10000 ? 0 : 1)}s` : `${Math.round(ms)}ms`)

const LOG_COLS = 'grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_76px_104px_48px_64px]'

export function SearchPanel({ logs, onRefreshLogs, onOpenItem }: SearchPanelProps) {
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [results, setResults] = useState<PreviewItem[] | null>(null)
  const [lastQuery, setLastQuery] = useState('')
  const [logFilter, setLogFilter] = useState<'all' | 'new' | 'err'>('all')
  const [refreshing, setRefreshing] = useState(false)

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
      setLastQuery(q)
    } catch (err) {
      toast.error((err as Error).message || '检索失败')
    } finally {
      setSearching(false)
    }
  }

  const refreshLogs = async () => {
    setRefreshing(true)
    try {
      await onRefreshLogs()
    } finally {
      setRefreshing(false)
    }
  }

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (logFilter === 'new') return (l.items_new ?? 0) > 0
      if (logFilter === 'err') return l.status === 'error' || l.status === 'auth_expired'
      return true
    })
  }, [logs, logFilter])

  /* ── Summary computed from logs ── */
  const summary = useMemo(() => {
    const total = logs.length
    let errors = 0
    let withNew = 0
    let newItems = 0
    let latSum = 0
    let latN = 0
    let maxLat = 0
    for (const l of logs) {
      if (isErrLog(l)) errors += 1
      if ((l.items_new ?? 0) > 0) withNew += 1
      newItems += l.items_new ?? 0
      if (l.latency_ms && l.latency_ms > 0) {
        latSum += l.latency_ms
        latN += 1
        if (l.latency_ms > maxLat) maxLat = l.latency_ms
      }
    }
    const successRate = total ? ((total - errors) / total) * 100 : 0
    // Oldest → newest for the sparkline (logs arrive newest first).
    const latSeries = logs
      .filter((l) => (l.latency_ms ?? 0) > 0)
      .slice(0, 24)
      .map((l) => l.latency_ms as number)
      .reverse()
    return {
      total,
      errors,
      withNew,
      newItems,
      successRate,
      avgLat: latN ? latSum / latN : 0,
      maxLat,
      latSeries,
    }
  }, [logs])

  const rateTone: Tone =
    summary.total === 0 ? 'neutral' : summary.successRate >= 90 ? 'ok' : summary.successRate >= 70 ? 'warn' : 'err'

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<AppIcon icon={Search01Icon} />}
        title="检索"
        description="全文搜索历史文章，并监控每一次抓取的结果与耗时"
        meta={<Pill>SQLite FTS5</Pill>}
        actions={
          <QuietButton size="sm" aria-label="刷新日志" onClick={() => void refreshLogs()} disabled={refreshing}>
            <AppIcon icon={RefreshIcon} className={refreshing ? 'spin' : undefined} />
            刷新日志
          </QuietButton>
        }
      />

      {/* Summary strip (from fetch logs) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          i={0}
          label="成功率"
          value={Math.round(summary.successRate)}
          unit="%"
          hint={summary.total ? `近 ${summary.total} 次抓取` : '暂无抓取记录'}
          visual={<Ring value={summary.successRate} size={44} stroke={5} tone={rateTone} />}
        />
        <StatTile
          i={1}
          label="平均延迟"
          icon={<AppIcon icon={Timer01Icon} />}
          value={summary.avgLat ? fmtLatency(summary.avgLat) : '—'}
          hint={summary.maxLat ? `最慢 ${fmtLatency(summary.maxLat)}` : '无耗时数据'}
          visual={summary.latSeries.length > 1 ? <Sparkline data={summary.latSeries} width={72} height={28} /> : undefined}
        />
        <StatTile
          i={2}
          label="错误数"
          icon={<AppIcon icon={Alert02Icon} />}
          tone={summary.errors > 0 ? 'err' : undefined}
          value={summary.errors}
          unit="次"
          hint={summary.errors > 0 ? '含需重登与抓取失败' : '运行正常'}
          onClick={summary.errors > 0 ? () => setLogFilter('err') : undefined}
        />
        <StatTile
          i={3}
          label="新增条目"
          icon={<AppIcon icon={Database01Icon} />}
          value={summary.newItems}
          unit="篇"
          hint={`${summary.withNew} 次抓取带来更新`}
          onClick={summary.withNew > 0 ? () => setLogFilter('new') : undefined}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* ── Full-text search ── */}
        <Section
          i={4}
          icon={<AppIcon icon={Search01Icon} />}
          title="全文检索"
          subtitle="基于本地 SQLite FTS5 秒级搜索历史文章"
          action={results && results.length > 0 ? <Pill tone="accent">{results.length} 条</Pill> : undefined}
          bodyClassName="space-y-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void runSearch()
            }}
            className="flex items-center gap-2"
          >
            <TextInput
              value={query}
              onValueChange={setQuery}
              size="lg"
              start={<AppIcon icon={Search01Icon} />}
              placeholder="输入标题、正文或关键词"
              wrapperClassName="min-w-0 flex-1"
            />
            <GlassButton
              aria-label="搜索"
              type="submit"
              size="md"
              material="tinted"
              className={GLASS.primary}
              disabled={searching}
            >
              {searching ? '搜索中…' : '搜索'}
            </GlassButton>
          </form>

          {searching && results === null ? (
            <div className="space-y-2.5">
              {[0, 1, 2].map((k) => (
                <Skeleton key={k} className="h-[88px] rounded-[14px]" />
              ))}
            </div>
          ) : results === null ? (
            <EmptyState
              icon={<AppIcon icon={Search01Icon} />}
              title="输入关键词开始检索"
              hint="点击检索结果可直接阅读全文。"
            />
          ) : results.length === 0 ? (
            <EmptyState
              key={`empty-${lastQuery}`}
              icon={<AppIcon icon={Search01Icon} />}
              title="未找到匹配文章"
              hint="换个关键词试试。"
            />
          ) : (
            <div key={lastQuery} className="space-y-2">
              <div className="text-[11px] text-faint">
                「<span className="text-muted-foreground">{lastQuery}</span>」的检索结果
              </div>
              <div className="max-h-[680px] space-y-2.5 overflow-y-auto thin-scroll pr-0.5">
                {results.map((item, idx) => (
                  <PreviewCard
                    key={`${item.canonical_url || item.title}-${idx}`}
                    item={item}
                    i={Math.min(idx, 12)}
                    onClick={() => onOpenItem(item)}
                  />
                ))}
              </div>
            </div>
          )}
        </Section>

        {/* ── Fetch logs ── */}
        <Section
          i={5}
          icon={<AppIcon icon={Activity01Icon} />}
          title="抓取动态"
          subtitle="最近的抓取请求与结果"
          flush
        >
          <div className="hairline-b px-4 py-3 sm:px-5">
            <div className="max-w-full overflow-x-auto no-scrollbar">
              <GlassTabs
                aria-label="日志筛选"
                size="sm"
                value={logFilter}
                onValueChange={setLogFilter}
                options={[
                  { value: 'all', label: `全部 ${logs.length}` },
                  { value: 'new', label: `有更新 ${summary.withNew}` },
                  { value: 'err', label: `异常 ${summary.errors}` },
                ]}
              />
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="p-4 sm:p-5">
              <EmptyState
                key={logFilter}
                icon={<AppIcon icon={logFilter === 'err' ? CheckmarkCircle02Icon : Activity01Icon} />}
                title="暂无记录"
                hint={logFilter === 'err' ? '没有异常抓取。' : undefined}
              />
            </div>
          ) : (
            <div key={logFilter} className="anim-fade" role="table" aria-label="抓取日志">
              <div
                role="row"
                className={`hidden ${LOG_COLS} items-center gap-3 px-4 py-2 text-[11px] font-medium text-faint hairline-b sm:grid sm:px-5`}
              >
                <span role="columnheader">订阅源</span>
                <span role="columnheader">状态</span>
                <span role="columnheader">延迟</span>
                <span role="columnheader" className="text-right">
                  新增
                </span>
                <span role="columnheader" className="text-right">
                  时间
                </span>
              </div>
              <div className="stagger max-h-[600px] divide-y divide-border overflow-y-auto thin-scroll">
                {filteredLogs.map((l, idx) => {
                  const isErr = isErrLog(l)
                  const is304 = l.status === 'not_modified'
                  const tone: Tone = isErr ? 'err' : is304 ? 'neutral' : 'ok'
                  const statusText =
                    l.status === 'auth_expired'
                      ? '需重登'
                      : l.status === 'error'
                        ? '异常'
                        : is304
                          ? '304 命中'
                          : '成功'
                  const detail = is304
                    ? '内容未变更'
                    : isErr
                      ? '抓取失败'
                      : `识别 ${l.items_found ?? 0} · 新增 ${l.items_new ?? 0}`
                  const lat = l.latency_ms ?? 0
                  const latTone: Tone = lat > 5000 ? 'err' : lat > 2000 ? 'warn' : 'accent'
                  const newCount = l.items_new ?? 0

                  return (
                    <div
                      key={`${l.source_id}-${l.created_at}-${idx}`}
                      role="row"
                      className={`grid ${LOG_COLS} min-h-[48px] items-center gap-3 px-4 py-2.5 text-xs transition-colors hover:bg-muted sm:px-5`}
                    >
                      {/* Source */}
                      <div role="cell" className="min-w-0">
                        <div className="flex min-w-0 items-center gap-2">
                          <StatusDot tone={tone} pulse={isErr} />
                          <span className="truncate font-medium text-foreground">
                            {l.source_name || l.source_id.slice(0, 8)}
                          </span>
                          {l.level && <Pill className="shrink-0">{l.level}</Pill>}
                        </div>
                        <div className="mt-0.5 truncate pl-3.5 text-[11px] text-muted-foreground">
                          {l.error_msg ? (
                            <span className="text-err" title={l.error_msg}>
                              {l.error_msg}
                            </span>
                          ) : (
                            detail
                          )}
                          <span className="text-faint sm:hidden">
                            {lat ? ` · ${fmtLatency(lat)}` : ''} · {formatRelTime(l.created_at)}
                          </span>
                        </div>
                      </div>

                      {/* Status */}
                      <div role="cell" className="flex justify-end sm:justify-start">
                        <Pill tone={tone}>{statusText}</Pill>
                      </div>

                      {/* Latency */}
                      <div role="cell" className="hidden items-center gap-2 sm:flex">
                        {lat ? (
                          <>
                            <Meter value={lat} max={summary.maxLat || lat} tone={latTone} height={4} className="flex-1" />
                            <span className="w-10 shrink-0 text-right text-[11px] text-muted-foreground tabular">
                              {fmtLatency(lat)}
                            </span>
                          </>
                        ) : (
                          <span className="text-[11px] text-faint">—</span>
                        )}
                      </div>

                      {/* New */}
                      <div
                        role="cell"
                        className={`hidden text-right tabular sm:block ${newCount > 0 ? 'font-semibold text-ok' : 'text-faint'}`}
                      >
                        {newCount > 0 ? `+${newCount}` : '0'}
                      </div>

                      {/* Time */}
                      <div role="cell" className="hidden text-right text-[11px] text-faint tabular sm:block">
                        {formatRelTime(l.created_at)}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </Section>
      </div>
    </div>
  )
}
