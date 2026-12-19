import { useEffect, useRef, useState } from 'react'
import { ViewOffSlashIcon } from '@hugeicons/core-free-icons'
import { GlassTabs } from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogIcon,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  BookOpen01Icon,
  Cancel01Icon,
  Clock01Icon,
  CodeIcon,
  Copy01Icon,
  CpuIcon,
  FlashIcon,
  Globe02Icon,
  Key01Icon,
  LockKeyIcon,
  RefreshIcon,
  RssIcon,
  Shield01Icon,
  TranslateIcon,
  ViewIcon,
  Wrench01Icon,
  type IconType,
} from '@/components/Icons'
import {
  Chip,
  Collapse,
  CopyField,
  Disclosure,
  EmptyState,
  FieldRow,
  IconButton,
  KeyValue,
  KeyValueList,
  Pill,
  QuietButton,
  Ring,
  SectionLabel,
  SelectField,
  SettingToggleRow,
  Skeleton,
  StatusDot,
  TextInput,
  type Tone,
} from '@/components/ui'
import {
  api,
  copyText,
  formatNextFetch,
  formatRelTime,
  formatUptime,
  LANG_OPTIONS,
  langLabel,
} from '@/lib/api'
import { hideBrokenImage, hostOf, safeHref, safeMediaURL, sanitizeReaderHTML } from '@/lib/sanitize'
import type { HealthResponse, PreviewItem, RecipeVersion, Source, Translator } from '@/lib/types'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/** The scrolling body of a dialog: the pane itself never scrolls. */
const DIALOG_BODY = 'min-h-0 flex-1 overflow-y-auto thin-scroll -mx-1 px-1'

/* ── 1. Engine Diagnostics Dialog ─────────────────────────────────────────── */
const ALL_LEVELS = ['L0', 'L1', 'L2', 'L3']

export function DiagnosticsDialog({
  open,
  onOpenChange,
  health,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  health: HealthResponse | null
}) {
  const online = Boolean(health)
  const workerOk = health?.worker?.status === 'ok'
  const levels = workerOk ? health?.worker?.available_levels || ['L0', 'L1'] : ['L0']
  const levelSet = Array.from(new Set([...ALL_LEVELS, ...levels]))

  const engineValue = workerOk
    ? `运行中 · ${health?.worker?.profile || 'lite'} (${(health?.worker?.available_levels || ['L0', 'L1']).join('/')})`
    : '未连接（仅 L0 基础模式）'
  const parseValue = health?.worker?.llm_configured
    ? `AI 增强 · ${health.worker.llm_model || 'LLM'}`
    : '零 LLM 确定性引擎'
  const securityValue = health?.panel_https_only
    ? `仅 HTTPS${health.domain ? ` · ${health.domain}` : ''}`
    : '本地开发模式'
  const smtpValue = health?.smtp_enabled ? health.smtp_domain || '已启用' : '未启用'
  const rootURL = health?.public_url || location.origin

  const checks: { label: string; ok: boolean }[] = [
    { label: '控制面', ok: online },
    { label: '抓取引擎', ok: workerOk },
    { label: '面板 HTTPS', ok: Boolean(health?.panel_https_only) },
    { label: '邮件简报', ok: Boolean(health?.smtp_enabled) },
  ]
  const passed = checks.filter((c) => c.ok).length
  const score = Math.round((passed / checks.length) * 100)
  const scoreTone: Tone = !online ? 'err' : score >= 75 ? 'ok' : score >= 50 ? 'warn' : 'err'
  const headTone: Tone = !online ? 'err' : workerOk ? 'ok' : 'warn'
  const headLabel = !online ? '控制面离线' : workerOk ? '引擎运行中' : '基础模式'

  const rows: { label: string; value: string; tone: Tone; icon: IconType }[] = [
    { label: '抓取引擎', value: engineValue, tone: workerOk ? 'ok' : 'warn', icon: CpuIcon },
    { label: '解析模式', value: parseValue, tone: health?.worker?.llm_configured ? 'accent' : 'neutral', icon: FlashIcon },
    { label: '面板安全', value: securityValue, tone: health?.panel_https_only ? 'ok' : 'neutral', icon: Shield01Icon },
    { label: '邮件简报域名', value: smtpValue, tone: health?.smtp_enabled ? 'ok' : 'neutral', icon: Globe02Icon },
  ]

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="!w-[min(30rem,calc(100%-2rem))]">
        <GlassDialogTitle>引擎状态</GlassDialogTitle>
        <GlassDialogDescription>当前实例核心与抓取服务运行信息。</GlassDialogDescription>

        <div className={cx(DIALOG_BODY, 'space-y-4 py-0.5')}>
          {/* Health summary */}
          <div className="flex items-center gap-4 rounded-[16px] border border-border bg-surface/70 p-3.5">
            <Ring value={score} size={64} stroke={6} tone={scoreTone}>
              <span className="text-[13px] text-foreground">
                {passed}/{checks.length}
              </span>
            </Ring>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
                <StatusDot tone={headTone} pulse={headTone === 'ok'} />
                {headLabel}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {checks.map((c) => (
                  <Pill key={c.label} tone={c.ok ? 'ok' : 'neutral'} dot>
                    {c.label}
                  </Pill>
                ))}
              </div>
            </div>
          </div>

          {/* Runtime tiles */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="surface-inset rounded-[14px] px-3.5 py-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-faint [&_svg]:size-3.5">
                <AppIcon icon={CpuIcon} /> Go Core 内存
              </div>
              <div className="mt-1.5 text-[20px] leading-none font-semibold tracking-[-0.02em] text-foreground tabular">
                {(health?.go_alloc_mb ?? 0).toFixed(1)}
                <span className="ml-1 text-xs font-medium text-muted-foreground">MB</span>
              </div>
            </div>
            <div className="surface-inset rounded-[14px] px-3.5 py-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-faint [&_svg]:size-3.5">
                <AppIcon icon={Clock01Icon} /> 运行时长
              </div>
              <div className="mt-1.5 truncate text-[20px] leading-none font-semibold tracking-[-0.02em] text-foreground tabular">
                {formatUptime(health?.uptime_seconds)}
              </div>
            </div>
          </div>

          {/* Worker levels */}
          <div>
            <SectionLabel className="mb-2">抓取级别</SectionLabel>
            <div className="flex flex-wrap gap-1.5">
              {levelSet.map((lv) => {
                const on = levels.includes(lv)
                return (
                  <Pill key={lv} tone={on ? 'ok' : 'neutral'} dot={on} className={on ? '' : 'opacity-60'}>
                    <span className="font-mono">{lv}</span>
                  </Pill>
                )
              })}
            </div>
          </div>

          {/* Detail rows */}
          <KeyValueList className="rounded-[14px] border border-border bg-surface/55 px-3.5">
            {rows.map((r) => (
              <KeyValue
                key={r.label}
                label={
                  <span className="flex items-center gap-2 [&_svg]:size-3.5 [&_svg]:text-faint">
                    <AppIcon icon={r.icon} />
                    {r.label}
                  </span>
                }
                value={
                  <span className="inline-flex max-w-full items-center gap-1.5" title={r.value}>
                    <StatusDot tone={r.tone} />
                    <span className="truncate">{r.value}</span>
                  </span>
                }
              />
            ))}
          </KeyValueList>

          <CopyField label="订阅根地址" value={rootURL} copyLabel="已复制订阅根地址" />
        </div>

        <GlassDialogFooter>
          <GlassDialogClose variant="solid">完成</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

/* ── 2. Auth Token Dialog ─────────────────────────────────────────────────── */
export function AuthDialog({
  open,
  onOpenChange,
  initialToken,
  onSave,
  onClear,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialToken: string
  onSave: (token: string) => void
  onClear: () => void
}) {
  const [value, setValue] = useState(initialToken)
  const [reveal, setReveal] = useState(false)

  useEffect(() => {
    if (open) {
      setValue(initialToken)
      setReveal(false)
    }
  }, [open, initialToken])

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <GlassDialogIcon>
          <AppIcon icon={Key01Icon} />
        </GlassDialogIcon>
        <GlassDialogTitle>管理密钥</GlassDialogTitle>
        <GlassDialogDescription>
          填入部署配置中的 <code className="font-mono text-[13px]">RSSBAR_ADMIN_TOKEN</code> 以访问控制台接口。
        </GlassDialogDescription>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSave(value.trim())
            onOpenChange(false)
          }}
          className="flex flex-col gap-4"
        >
          <div className="space-y-2">
            <TextInput
              type={reveal ? 'text' : 'password'}
              size="lg"
              value={value}
              onValueChange={setValue}
              placeholder="输入 Admin Token"
              autoComplete="off"
              spellCheck={false}
              autoFocus
              className="font-mono tracking-wide"
              start={<AppIcon icon={LockKeyIcon} />}
              end={
                <IconButton
                  size="xs"
                  aria-label={reveal ? '隐藏密钥' : '显示密钥'}
                  onClick={() => setReveal((r) => !r)}
                >
                  <AppIcon icon={reveal ? ViewOffSlashIcon : ViewIcon} />
                </IconButton>
              }
            />
            <div className="flex min-h-7 items-center justify-between gap-2 px-1 text-[12px]">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <StatusDot tone={initialToken ? 'ok' : 'neutral'} />
                {initialToken ? '本浏览器已保存密钥' : '尚未保存密钥'}
              </span>
              {initialToken && (
                <QuietButton
                  size="xs"
                  variant="danger"
                  onClick={() => {
                    onClear()
                    onOpenChange(false)
                  }}
                >
                  清除缓存
                </QuietButton>
              )}
            </div>
          </div>
          <GlassDialogFooter>
            <GlassDialogClose>取消</GlassDialogClose>
            <GlassDialogClose type="submit" variant="solid">
              保存连接
            </GlassDialogClose>
          </GlassDialogFooter>
        </form>
      </GlassDialogContent>
    </GlassDialog>
  )
}

/* ── 3. Source Items Reader Dialog ────────────────────────────────────────── */
export function ReaderDialog({
  open,
  onOpenChange,
  source,
  singleItem,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  source: Source | null
  singleItem: PreviewItem | null
}) {
  const [items, setItems] = useState<PreviewItem[]>([])
  const [loading, setLoading] = useState(false)
  const [rawMode, setRawMode] = useState(false)
  const [active, setActive] = useState(0)
  const [mobileView, setMobileView] = useState<'list' | 'read'>('list')
  const readerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    if (singleItem) {
      setItems([singleItem])
      setLoading(false)
      return
    }
    if (!source) return
    let active = true
    setLoading(true)
    api<{ items?: PreviewItem[] }>(`/api/v1/sources/${source.id}/items?limit=25${rawMode ? '&raw=1' : ''}`)
      .then((res) => {
        if (active) setItems(res.items || [])
      })
      .catch((err) => {
        if (active) toast.error(err.message || '加载文章失败')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [open, source, singleItem, rawMode])

  useEffect(() => {
    if (!open) setRawMode(false)
  }, [open, source?.id])

  useEffect(() => {
    setActive(0)
    setMobileView(singleItem ? 'read' : 'list')
  }, [open, source?.id, singleItem])

  const idx = Math.min(active, Math.max(0, items.length - 1))
  const current = items[idx] as PreviewItem | undefined

  useEffect(() => {
    readerRef.current?.scrollTo({ top: 0 })
  }, [idx, current?.canonical_url, rawMode])

  const trEnabled = Boolean(source?.translation?.enabled)
  const withRail = Boolean(source) && !singleItem
  const select = (i: number) => {
    setActive(i)
    setMobileView('read')
  }

  const currentHref = current ? safeHref(current.canonical_url) : ''
  const currentHTML = current ? sanitizeReaderHTML(current.content_html || current.summary || current.content_text || '') : ''
  const currentHost = current ? hostOf(current.canonical_url) : ''

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent
        tint={0.86}
        className={withRail ? '!w-[min(72rem,calc(100%-1.5rem))]' : '!w-[min(48rem,calc(100%-1.5rem))]'}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-current/8 [&_svg]:size-5">
              <AppIcon icon={singleItem ? BookOpen01Icon : RssIcon} />
            </span>
            <div className="min-w-0">
              <GlassDialogTitle className="truncate">
                {singleItem ? singleItem.title || '文章正文' : source?.name || '在线阅读'}
              </GlassDialogTitle>
              {source && (
                <p className="mt-0.5 truncate text-xs opacity-65 tabular">
                  最近 {items.length} 篇
                  {trEnabled && !rawMode
                    ? ` · ${source.translation?.mode === 'translated_only' ? '仅译文' : '双语'} (${langLabel(source.translation?.target_lang)})`
                    : ''}
                </p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {source && trEnabled && (
              <GlassTabs
                aria-label="阅读模式"
                size="sm"
                value={rawMode ? 'raw' : 'tr'}
                onValueChange={(v) => setRawMode(v === 'raw')}
                options={[
                  { value: 'tr', label: '译文' },
                  { value: 'raw', label: '原文' },
                ]}
              />
            )}
            <IconButton aria-label="关闭阅读" size="md" onClick={() => onOpenChange(false)}>
              <AppIcon icon={Cancel01Icon} />
            </IconButton>
          </div>
        </div>

        {/* Body */}
        <div
          className={cx(
            'grid min-h-0 gap-3 pb-2',
            withRail ? 'h-[min(74dvh,780px)] grid-cols-1 md:grid-cols-[280px_minmax(0,1fr)]' : 'h-[min(72dvh,760px)] grid-cols-1',
          )}
          onErrorCapture={(e) => {
            if (e.target instanceof HTMLImageElement) hideBrokenImage(e.target)
          }}
        >
          {withRail && (
            <nav
              aria-label="文章列表"
              className={cx('min-h-0 overflow-y-auto thin-scroll -mx-1 px-1', mobileView === 'read' && 'hidden md:block')}
            >
              {loading ? (
                <div className="space-y-2">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="space-y-2 rounded-[14px] p-3">
                      <Skeleton className="h-3.5 w-11/12" />
                      <Skeleton className="h-3 w-2/3" />
                    </div>
                  ))}
                </div>
              ) : !items.length ? null : (
                <ol className="stagger space-y-1">
                  {items.map((it, i) => {
                    const on = i === idx
                    const thumb = safeMediaURL(it.image_url)
                    return (
                      <li key={`${it.canonical_url || it.title}-${i}`}>
                        <button
                          type="button"
                          aria-current={on ? 'true' : undefined}
                          onClick={() => select(i)}
                          className={cx(
                            'flex w-full items-start gap-3 rounded-[14px] border px-3 py-2.5 text-left transition-[background-color,border-color,box-shadow] duration-200',
                            on
                              ? 'border-border-strong bg-surface/90 shadow-[0_6px_18px_-12px_rgba(0,0,0,0.35)]'
                              : 'border-transparent hover:bg-current/[0.05]',
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span
                              className={cx(
                                'line-clamp-2 text-[13px] leading-snug font-medium',
                                on ? 'text-foreground' : 'text-foreground/85',
                              )}
                            >
                              {it.title || '无标题'}
                            </span>
                            <span className="mt-1 flex items-center gap-1.5 truncate text-[11px] text-faint">
                              {on && <StatusDot tone="accent" />}
                              {it.author && <span className="max-w-[110px] truncate">{it.author}</span>}
                              {it.author && it.published_at && <span>·</span>}
                              {it.published_at && <span className="tabular">{formatRelTime(it.published_at)}</span>}
                            </span>
                          </span>
                          {thumb && (
                            <img
                              src={thumb}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="size-11 shrink-0 rounded-[9px] border border-border object-cover"
                            />
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ol>
              )}
            </nav>
          )}

          <div
            ref={readerRef}
            className={cx(
              'min-h-0 overflow-y-auto thin-scroll rounded-[22px] border border-border bg-surface/75',
              withRail && mobileView === 'list' && 'hidden md:block',
            )}
          >
            {loading ? (
              <div className="mx-auto max-w-[680px] space-y-3 px-5 py-8 sm:px-10">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-7 w-5/6" />
                <Skeleton className="h-7 w-2/3" />
                <div className="h-4" />
                {Array.from({ length: 7 }).map((_, i) => (
                  <Skeleton key={i} className={cx('h-3.5', i % 3 === 2 ? 'w-3/5' : 'w-full')} />
                ))}
              </div>
            ) : !current ? (
              <div className="flex h-full items-center justify-center p-6">
                <EmptyState
                  icon={<AppIcon icon={BookOpen01Icon} />}
                  title="暂无文章内容"
                  hint="该订阅尚未抓取到条目，稍后再来看看。"
                  className="w-full max-w-sm border-0"
                />
              </div>
            ) : (
              <article key={`${idx}-${current.canonical_url || current.title}-${rawMode ? 'r' : 't'}`} className="anim-fade mx-auto max-w-[680px] px-5 py-7 sm:px-10 sm:py-9">
                {withRail && (
                  <button
                    type="button"
                    onClick={() => setMobileView('list')}
                    className="mb-4 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground md:hidden [&_svg]:size-3.5"
                  >
                    <AppIcon icon={ArrowLeft01Icon} /> 文章列表
                  </button>
                )}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
                  <span className="font-medium text-foreground/80">{currentHost || source?.name || '原文'}</span>
                  {current.author && <span>· {current.author}</span>}
                  {current.published_at && <span className="tabular">· {formatRelTime(current.published_at)}</span>}
                </div>
                <h2 className="mt-2 text-[24px] leading-[1.3] font-semibold tracking-[-0.02em] text-pretty text-foreground sm:text-[26px]">
                  {current.title || '无标题'}
                </h2>
                {currentHref && (
                  <a
                    href={currentHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1 rounded-full border border-border bg-surface/70 px-3 py-1 text-[12px] font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground [&_svg]:size-3"
                  >
                    阅读原文 <AppIcon icon={ArrowUpRight01Icon} />
                  </a>
                )}
                <div className="my-6 h-px bg-border" />
                {currentHTML ? (
                  <div className="reader-prose" dangerouslySetInnerHTML={{ __html: currentHTML }} />
                ) : (
                  <p className="text-sm text-muted-foreground">这篇文章没有可显示的正文。</p>
                )}

                {withRail && items.length > 1 && (
                  <div className="mt-10 flex items-center justify-between gap-2 border-t border-border pt-4">
                    <QuietButton variant="ghost" disabled={idx <= 0} onClick={() => setActive(idx - 1)}>
                      <AppIcon icon={ArrowLeft01Icon} /> 上一篇
                    </QuietButton>
                    <span className="text-[11px] text-faint tabular">
                      {idx + 1} / {items.length}
                    </span>
                    <QuietButton variant="ghost" disabled={idx >= items.length - 1} onClick={() => setActive(idx + 1)}>
                      下一篇 <AppIcon icon={ArrowRight01Icon} />
                    </QuietButton>
                  </div>
                )}
              </article>
            )}
          </div>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  )
}

/* ── 4. Feed Formats Dialog ───────────────────────────────────────────────── */
export function FormatsDialog({
  open,
  onOpenChange,
  source,
  publicURL,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  source: Source | null
  publicURL: string
}) {
  if (!source) return null
  const base = (publicURL || location.origin).replace(/\/$/, '')
  const rss = `${base}/feeds/${source.slug}.xml`
  const atom = `${base}/feeds/${source.slug}.atom`
  const json = `${base}/feeds/${source.slug}.json`
  const feedScheme = rss.replace(/^https?:\/\//i, 'feed://')

  const entries = [
    { label: 'RSS 2.0', url: rss, ext: 'XML' },
    { label: 'Atom 1.0', url: atom, ext: 'ATOM' },
    { label: 'JSON Feed 1.1', url: json, ext: 'JSON' },
    { label: '阅读器直达 (feed://)', url: feedScheme, ext: 'FEED' },
  ]

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="!w-[min(34rem,calc(100%-2rem))]">
        <GlassDialogTitle>订阅格式 · {source.name}</GlassDialogTitle>
        <GlassDialogDescription>支持所有标准 RSS 阅读器与客户端直连。</GlassDialogDescription>
        <div className={cx(DIALOG_BODY, 'space-y-3.5 py-0.5')}>
          {entries.map((entry) => (
            <CopyField
              key={entry.label}
              label={
                <span className="flex items-center gap-2">
                  <span className="text-foreground/80">{entry.label}</span>
                  <span className="rounded-[5px] bg-current/8 px-1.5 font-mono text-[9.5px] leading-4 tracking-wide">{entry.ext}</span>
                </span>
              }
              value={entry.url}
              copyLabel={`已复制 ${entry.label}`}
            />
          ))}
        </div>
        <GlassDialogFooter>
          <GlassDialogClose>关闭</GlassDialogClose>
          <GlassDialogClose variant="solid" onClick={() => window.open(rss, '_blank', 'noopener,noreferrer')}>
            查看 XML
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

/* ── 5. Push Ingest Info Dialog ───────────────────────────────────────────── */
export function PushInfoDialog({
  open,
  onOpenChange,
  source,
  publicURL,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  source: Source | null
  publicURL: string
}) {
  if (!source) return null
  const base = (publicURL || location.origin).replace(/\/$/, '')
  const curlCmd = `curl -X POST "${base}/api/v1/ingest/${source.id}" \\
  -H "Authorization: Bearer ${source.push_token || '<PUSH_TOKEN>'}" \\
  -H "Content-Type: application/json" \\
  -d '{"items":[{"title":"标题","canonical_url":"https://example.com/1","summary":"正文摘要"}]}'`

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="!w-[min(36rem,calc(100%-2rem))]">
        <GlassDialogTitle>推送通道参数</GlassDialogTitle>
        <GlassDialogDescription>{source.name}</GlassDialogDescription>
        <div className={cx(DIALOG_BODY, 'space-y-3.5 py-0.5')}>
          <CopyField label="推送端点 (POST)" value={`${base}/api/v1/ingest/${source.id}`} copyLabel="已复制推送端点" />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <CopyField label="Source ID" value={source.id} copyLabel="已复制 ID" />
            {source.push_token && (
              <CopyField label="Push Token · 悬停查看" value={source.push_token} copyLabel="已复制 Token" secret />
            )}
          </div>
          <div className="overflow-hidden rounded-[14px] border border-border bg-code">
            <div className="flex items-center justify-between gap-2 border-b border-border py-1 pr-1 pl-3.5">
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-faint [&_svg]:size-3.5">
                <AppIcon icon={CodeIcon} /> Webhook 示例 · curl
              </span>
              <IconButton size="xs" aria-label="复制命令" onClick={() => copyText(curlCmd, '已复制 curl 示例')}>
                <AppIcon icon={Copy01Icon} />
              </IconButton>
            </div>
            <pre className="thin-scroll overflow-x-auto p-3.5 font-mono text-[11px] leading-relaxed text-foreground">{curlCmd}</pre>
          </div>
        </div>
        <GlassDialogFooter>
          <GlassDialogClose variant="solid">完成</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

/* ── 6. Source Edit Settings Dialog ───────────────────────────────────────── */
const QUICK_POLL_MINS = [1, 5, 10, 15, 30, 60, 180, 720, 1440]

export function SourceSettingsDialog({
  open,
  onOpenChange,
  source,
  translators,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  source: Source | null
  translators: Translator[]
  onSaved: () => Promise<void> | void
}) {
  const [name, setName] = useState('')
  const [pollMin, setPollMin] = useState('30')
  const [enabled, setEnabled] = useState(true)
  const [fullText, setFullText] = useState(false)
  const [proxyMedia, setProxyMedia] = useState(true)
  const [autoHeal, setAutoHeal] = useState(true)
  const [egress, setEgress] = useState('')

  const [trEnabled, setTrEnabled] = useState(false)
  const [trMode, setTrMode] = useState<'bilingual' | 'translated_only'>('bilingual')
  const [trLang, setTrLang] = useState('zh-CN')
  const [trEngine, setTrEngine] = useState('')
  const [trBody, setTrBody] = useState(true)
  const [healing, setHealing] = useState(false)

  useEffect(() => {
    if (!open || !source) return
    setName(source.name || '')
    setPollMin(String(Math.max(1, Math.round((source.poll_interval_sec || 1800) / 60))))
    setEnabled(source.enabled !== false)
    setFullText(Boolean(source.full_text))
    setProxyMedia(source.proxy_media !== false)
    setAutoHeal(source.auto_heal !== false)
    setEgress(source.egress_profile || '')
    setTrEnabled(Boolean(source.translation?.enabled))
    setTrMode(source.translation?.mode === 'translated_only' ? 'translated_only' : 'bilingual')
    setTrLang(source.translation?.target_lang || 'zh-CN')
    setTrEngine(source.translation?.translator_id || '')
    setTrBody(source.translation?.translate_body !== false)
  }, [open, source])

  if (!source) return null

  const engineOptions = [
    { value: '', label: '默认引擎' },
    ...translators.map((t) => ({ value: t.id, label: `${t.name} (${t.provider})` })),
  ]

  const handleSave = async () => {
    const mins = Math.min(1440, Math.max(1, parseInt(pollMin, 10) || 30))
    await api(`/api/v1/sources/${source.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: name.trim() || source.name,
        egress_profile: egress.trim(),
        poll_interval_sec: mins * 60,
        enabled,
        full_text: fullText,
        proxy_media: proxyMedia,
        auto_heal: autoHeal,
      }),
    })
    await api(`/api/v1/sources/${source.id}/translation`, {
      method: 'PUT',
      body: JSON.stringify({
        enabled: trEnabled,
        translator_id: trEngine,
        target_lang: trLang,
        mode: trMode,
        translate_body: trBody,
      }),
    })
    toast.success('设置已保存')
    await onSaved()
  }

  const handleHeal = async () => {
    setHealing(true)
    try {
      const res = await api<{ healed?: boolean; new_version?: number; error?: string }>(
        `/api/v1/sources/${source.id}/heal`,
        { method: 'POST' },
      )
      if (res.healed) {
        toast.success(`已自动修复至规则 v${res.new_version || ''}`)
        await onSaved()
      } else {
        toast.warning(res.error || '当前规则无需修复或无法自动恢复')
      }
    } catch (err) {
      toast.error((err as Error).message || '修复失败')
    } finally {
      setHealing(false)
    }
  }

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="!w-[min(36rem,calc(100%-2rem))]">
        <GlassDialogTitle>订阅设置</GlassDialogTitle>
        <GlassDialogDescription>
          {source.last_fetch_at ? `上次更新 ${formatRelTime(source.last_fetch_at)}` : '尚未抓取'}
          {source.type === 'web' && source.next_fetch_at ? ` · 下次 ${formatNextFetch(source.next_fetch_at)}` : ''}
        </GlassDialogDescription>

        <div className={cx(DIALOG_BODY, 'space-y-5 py-0.5')}>
          {/* Basics */}
          <section className="space-y-3">
            <SectionLabel>基本信息</SectionLabel>
            <FieldRow label="订阅名称">
              <TextInput value={name} onValueChange={setName} />
            </FieldRow>

            {source.type === 'web' && (
              <FieldRow label="刷新间隔（分钟）" hint="1–1440 分钟">
                <TextInput
                  type="number"
                  min={1}
                  max={1440}
                  value={pollMin}
                  onValueChange={setPollMin}
                  clearable={false}
                  className="tabular"
                  end={<span className="pr-1.5 text-[11px] text-faint">分钟</span>}
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {QUICK_POLL_MINS.map((m) => (
                    <Chip key={m} active={String(m) === pollMin} onClick={() => setPollMin(String(m))} className="tabular">
                      {m < 60 ? `${m}m` : `${m / 60}h`}
                    </Chip>
                  ))}
                </div>
              </FieldRow>
            )}
          </section>

          {/* Fetch behaviour */}
          <section className="space-y-2">
            <SectionLabel>抓取行为</SectionLabel>
            <div className="surface-inset divide-y divide-border rounded-[14px] px-3.5">
              <SettingToggleRow
                icon={<AppIcon icon={RefreshIcon} />}
                label="自动更新"
                hint="按刷新间隔定时抓取"
                control={<Switch size="sm" label="" checked={enabled} onChange={setEnabled} />}
              />
              <SettingToggleRow
                icon={<AppIcon icon={BookOpen01Icon} />}
                label="全文抓取"
                hint="进入文章页提取完整正文"
                control={<Switch size="sm" label="" checked={fullText} onChange={setFullText} />}
              />
              <SettingToggleRow
                icon={<AppIcon icon={Shield01Icon} />}
                label="防盗链图片中转"
                hint="经由本实例代理图片"
                control={<Switch size="sm" label="" checked={proxyMedia} onChange={setProxyMedia} />}
              />
              <SettingToggleRow
                icon={<AppIcon icon={Wrench01Icon} />}
                label="规则自动自愈"
                hint="抓取失效时自动重新生成规则"
                control={<Switch size="sm" label="" checked={autoHeal} onChange={setAutoHeal} />}
              />
            </div>
          </section>

          {/* Translation */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <SectionLabel>智能翻译配置</SectionLabel>
              <Pill tone={trEnabled ? 'ok' : 'neutral'} dot={trEnabled}>
                {trEnabled ? '已启用' : '未启用'}
              </Pill>
            </div>
            <div className="surface-inset rounded-[14px] px-3.5">
              <SettingToggleRow
                icon={<AppIcon icon={TranslateIcon} />}
                label="启用此订阅翻译"
                hint={trEnabled ? `译为 ${langLabel(trLang)}` : '开启后可设置语言、引擎与呈现方式'}
                control={<Switch size="sm" label="" checked={trEnabled} onChange={setTrEnabled} />}
              />
              <Collapse open={trEnabled}>
                <div className="space-y-3 border-t border-border pt-1 pb-3.5">
                  <SettingToggleRow
                    label="同时翻译正文与摘要"
                    control={<Switch size="sm" label="" checked={trBody} onChange={setTrBody} />}
                  />
                  <SettingToggleRow
                    label="呈现方式"
                    control={
                      <GlassTabs
                        aria-label="翻译呈现方式"
                        size="sm"
                        value={trMode}
                        onValueChange={setTrMode}
                        options={[
                          { value: 'bilingual', label: '双语对照' },
                          { value: 'translated_only', label: '仅译文' },
                        ]}
                      />
                    }
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FieldRow label="目标语言">
                      <SelectField value={trLang} onValueChange={setTrLang} options={LANG_OPTIONS} className="w-full" />
                    </FieldRow>
                    <FieldRow label="翻译引擎">
                      <SelectField value={trEngine} onValueChange={setTrEngine} options={engineOptions} className="w-full" />
                    </FieldRow>
                  </div>
                </div>
              </Collapse>
            </div>
          </section>

          {/* Egress */}
          <Disclosure title="网络出口策略" hint={egress || '默认直连'} icon={<AppIcon icon={Globe02Icon} />}>
            <TextInput
              value={egress}
              onValueChange={setEgress}
              placeholder="direct / residential / proxy:socks5://..."
              className="font-mono text-xs"
            />
          </Disclosure>

          {source.type === 'web' && (
            <div className="flex items-center justify-between gap-3 rounded-[14px] border border-dashed border-border-strong px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-foreground">规则修复</div>
                <div className="text-[11px] text-muted-foreground">抓取异常时可尝试重新生成规则</div>
              </div>
              <QuietButton size="sm" disabled={healing} onClick={handleHeal}>
                <AppIcon icon={Wrench01Icon} className={healing ? 'spin' : undefined} /> {healing ? '修复中…' : '自动修复'}
              </QuietButton>
            </div>
          )}
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>取消</GlassDialogClose>
          <GlassDialogClose variant="solid" action={handleSave}>
            保存设置
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

/* ── 7. Recipe YAML & Rollback Dialog ─────────────────────────────────────── */
const visualWidth = (line: string) => {
  let w = 0
  for (const ch of line) w += ch.charCodeAt(0) > 255 ? 2 : ch === '\t' ? 2 : 1
  return w
}

export function RecipeDialog({
  open,
  onOpenChange,
  source,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  source: Source | null
  onSaved: () => Promise<void> | void
}) {
  const [yaml, setYaml] = useState('')
  const [versions, setVersions] = useState<RecipeVersion[]>([])
  const [rolling, setRolling] = useState<number | null>(null)

  useEffect(() => {
    if (!open || !source) return
    setYaml(source.recipe_yaml || '')
    api<{ versions?: RecipeVersion[] }>(`/api/v1/sources/${source.id}/recipes`)
      .then((res) => setVersions(res.versions || []))
      .catch(() => setVersions([]))
  }, [open, source])

  if (!source) return null

  const saveRecipe = async () => {
    const res = await api<{ version?: number }>(`/api/v1/sources/${source.id}/recipe`, {
      method: 'PUT',
      body: JSON.stringify({ recipe_yaml: yaml, reason: 'manual_ui' }),
    })
    toast.success(`已保存规则 v${res.version || ''}`)
    await onSaved()
  }

  const rollback = async (ver: number) => {
    setRolling(ver)
    try {
      await api(`/api/v1/sources/${source.id}/recipes/${ver}/rollback`, { method: 'POST' })
      toast.success(`已回滚至 v${ver}`)
      await onSaved()
      onOpenChange(false)
    } catch (err) {
      toast.error((err as Error).message || '回滚失败')
    } finally {
      setRolling(null)
    }
  }

  const lines = yaml.split('\n')
  const lineCount = Math.max(1, lines.length)
  const widest = lines.reduce((m, l) => Math.max(m, visualWidth(l)), 0)
  const dirty = yaml !== (source.recipe_yaml || '')
  const currentVer = source.recipe_version || 1

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="!w-[min(60rem,calc(100%-1.5rem))]">
        <GlassDialogTitle>规则编辑 · v{currentVer}</GlassDialogTitle>
        <GlassDialogDescription>{source.name}</GlassDialogDescription>

        <div className={cx(DIALOG_BODY, 'py-0.5')}>
          <div className="grid gap-3 md:h-[min(58dvh,560px)] md:grid-cols-[minmax(0,1fr)_230px]">
            {/* Editor */}
            <div className="flex h-[48dvh] min-h-0 flex-col overflow-hidden rounded-[16px] border border-border-strong bg-surface/70 md:h-auto">
              <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border pr-1 pl-3.5">
                <span className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-muted-foreground">
                  <AppIcon icon={CodeIcon} className="size-3.5 text-faint" />
                  <span className="truncate">recipe.yaml</span>
                  {dirty && <span className="size-1.5 shrink-0 rounded-full bg-warn" title="未保存的修改" />}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-[11px] text-faint tabular">
                    {lineCount} 行 · {yaml.length} 字符
                  </span>
                  <IconButton size="xs" aria-label="复制规则" disabled={!yaml} onClick={() => copyText(yaml, '已复制规则 YAML')}>
                    <AppIcon icon={Copy01Icon} />
                  </IconButton>
                </span>
              </div>
              <div className="thin-scroll flex min-h-0 flex-1 overflow-auto bg-code">
                <div
                  aria-hidden
                  className="sticky left-0 z-[1] shrink-0 border-r border-border bg-surface/90 py-3 pr-2.5 pl-3 text-right font-mono text-[11px] leading-5 whitespace-pre text-faint select-none tabular"
                >
                  {Array.from({ length: lineCount }, (_, i) => i + 1).join('\n')}
                </div>
                <textarea
                  value={yaml}
                  onChange={(e) => setYaml(e.target.value)}
                  rows={lineCount}
                  wrap="off"
                  spellCheck={false}
                  aria-label="YAML 抽取规则"
                  placeholder="YAML 抽取规则"
                  className="block min-h-full flex-1 resize-none overflow-hidden bg-transparent py-3 pr-6 pl-3 font-mono text-xs leading-5 whitespace-pre text-foreground caret-[var(--accent)] outline-none placeholder:text-faint"
                  style={{ minWidth: `${widest + 6}ch`, height: lineCount * 20 + 24 }}
                />
              </div>
            </div>

            {/* Version history */}
            <aside className="flex min-h-0 flex-col overflow-hidden rounded-[16px] border border-border bg-surface/55">
              <div className="flex h-9 shrink-0 items-center justify-between border-b border-border px-3.5">
                <span className="text-[11px] font-medium text-faint">历史版本</span>
                <span className="text-[11px] text-faint tabular">{versions.length}</span>
              </div>
              <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
                {versions.length === 0 ? (
                  <div className="px-4 py-8 text-center text-[11px] text-faint">暂无历史版本</div>
                ) : (
                  <ol className="stagger divide-y divide-border">
                    {versions.map((v) => {
                      const isCurrent = v.version === currentVer
                      return (
                        <li key={v.version} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-semibold text-foreground">v{v.version}</span>
                              {isCurrent && <Pill tone="accent">当前</Pill>}
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                              {v.reason || '—'}
                              {v.created_at && <span className="text-faint"> · {formatRelTime(v.created_at)}</span>}
                            </div>
                          </div>
                          <QuietButton
                            size="xs"
                            variant="ghost"
                            disabled={rolling === v.version}
                            onClick={() => rollback(v.version)}
                          >
                            {rolling === v.version ? '回滚中…' : '回滚'}
                          </QuietButton>
                        </li>
                      )
                    })}
                  </ol>
                )}
              </div>
            </aside>
          </div>
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>取消</GlassDialogClose>
          <GlassDialogClose variant="solid" action={saveRecipe}>
            校验并保存
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

/* ── 8. Shared Confirm Alert Dialog (Apple HIG) ───────────────────────────── */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  confirmLabel: string
  onConfirm: () => Promise<void> | void
}) {
  return (
    <GlassDialog alert open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <GlassDialogTitle>{title}</GlassDialogTitle>
        {description && <GlassDialogDescription>{description}</GlassDialogDescription>}
        <GlassDialogFooter>
          <GlassDialogClose>取消</GlassDialogClose>
          <GlassDialogClose variant="solid" action={onConfirm}>
            {confirmLabel}
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

/* ── 9. Social Discovery Error Recovery Dialog ────────────────────────────── */
export function SocialRecoveryDialog({
  open,
  onOpenChange,
  title,
  errorText,
  onGoVault,
  onForceSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  errorText: string
  onGoVault: () => void
  onForceSave: () => Promise<void>
}) {
  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <GlassDialogIcon>
          <AppIcon icon={LockKeyIcon} />
        </GlassDialogIcon>
        <GlassDialogTitle>{title}</GlassDialogTitle>
        <GlassDialogDescription>{errorText}</GlassDialogDescription>
        <GlassDialogFooter>
          <GlassDialogClose>取消</GlassDialogClose>
          <GlassDialogClose action={onForceSave}>先保存源</GlassDialogClose>
          <GlassDialogClose variant="solid" onClick={onGoVault}>
            去配置凭据
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
