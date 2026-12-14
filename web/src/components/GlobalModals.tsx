import { useEffect, useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  ArrowUpRight01Icon,
  Copy01Icon,
  Wrench01Icon,
} from '@/components/Icons'
import { FieldRow, GLASS, Pill, SettingToggleRow } from '@/components/ui'
import {
  api,
  copyText,
  formatNextFetch,
  formatRelTime,
  formatUptime,
  LANG_OPTIONS,
  langLabel,
} from '@/lib/api'
import { hideBrokenImage, safeHref, sanitizeReaderHTML } from '@/lib/sanitize'
import type { HealthResponse, PreviewItem, RecipeVersion, Source, Translator } from '@/lib/types'

/* ── 1. Engine Diagnostics Dialog ─────────────────────────────────────────── */
export function DiagnosticsDialog({
  open,
  onOpenChange,
  health,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  health: HealthResponse | null
}) {
  const rows: { label: string; value: string }[] = [
    {
      label: 'Go Core 内存 / 运行时长',
      value: `${(health?.go_alloc_mb ?? 0).toFixed(1)} MB · ${formatUptime(health?.uptime_seconds)}`,
    },
    {
      label: '抓取引擎',
      value:
        health?.worker?.status === 'ok'
          ? `运行中 · ${health.worker.profile || 'lite'} (${(health.worker.available_levels || ['L0', 'L1']).join('/')})`
          : '未连接（仅 L0 基础模式）',
    },
    {
      label: '解析模式',
      value: health?.worker?.llm_configured
        ? `AI 增强 · ${health.worker.llm_model || 'LLM'}`
        : '零 LLM 确定性引擎',
    },
    {
      label: '面板安全',
      value: health?.panel_https_only
        ? `仅 HTTPS${health.domain ? ` · ${health.domain}` : ''}`
        : '本地开发模式',
    },
    {
      label: '订阅根地址',
      value: health?.public_url || location.origin,
    },
    {
      label: '邮件简报域名',
      value: health?.smtp_enabled ? health.smtp_domain || '已启用' : '未启用',
    },
  ]

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <GlassDialogTitle>引擎状态</GlassDialogTitle>
        <GlassDialogDescription>当前实例核心与抓取服务运行信息。</GlassDialogDescription>
        <div className="min-h-0 flex-1 overflow-y-auto thin-scroll space-y-2 py-1">
          {rows.map((r) => (
            <div
              key={r.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs"
            >
              <span className="text-muted-foreground">{r.label}</span>
              <span className="max-w-[60%] truncate text-right font-medium text-foreground" title={r.value}>
                {r.value}
              </span>
            </div>
          ))}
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

  useEffect(() => {
    if (open) setValue(initialToken)
  }, [open, initialToken])

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <GlassDialogTitle>管理密钥</GlassDialogTitle>
        <GlassDialogDescription>
          填入部署配置中的 <code className="font-mono">RSSBAR_ADMIN_TOKEN</code> 以访问控制台接口。
        </GlassDialogDescription>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSave(value.trim())
            onOpenChange(false)
          }}
          className="space-y-4"
        >
          <GlassInput
            type="password"
            size="md"
            value={value}
            onValueChange={setValue}
            placeholder="输入 Admin Token"
            clearLabel="清空"
            className="w-full"
            autoFocus
          />
          <GlassDialogFooter>
            <GlassDialogClose>取消</GlassDialogClose>
            {initialToken && (
              <GlassDialogClose
                variant="destructive"
                onClick={() => {
                  onClear()
                }}
              >
                清除缓存
              </GlassDialogClose>
            )}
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

  const trEnabled = Boolean(source?.translation?.enabled)

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="!w-[min(48rem,calc(100%-1.5rem))]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <GlassDialogTitle className="truncate">{singleItem ? singleItem.title || '文章正文' : source?.name || '在线阅读'}</GlassDialogTitle>
            {source && (
              <p className="mt-0.5 text-xs opacity-65">
                最近 {items.length} 篇
                {trEnabled && !rawMode ? ` · ${source.translation?.mode === 'translated_only' ? '仅译文' : '双语'} (${langLabel(source.translation?.target_lang)})` : ''}
              </p>
            )}
          </div>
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
        </div>

        <div
          className="min-h-0 flex-1 overflow-y-auto thin-scroll space-y-4 pr-1"
          onErrorCapture={(e) => {
            if (e.target instanceof HTMLImageElement) hideBrokenImage(e.target)
          }}
        >
          {loading ? (
            <div className="py-12 text-center text-sm opacity-65">正在加载…</div>
          ) : !items.length ? (
            <div className="py-12 text-center text-sm opacity-65">暂无文章内容</div>
          ) : (
            items.map((it, idx) => {
              const href = safeHref(it.canonical_url)
              const html = sanitizeReaderHTML(it.content_html || it.summary || it.content_text || '')
              return (
                <article
                  key={`${it.canonical_url || it.title}-${idx}`}
                  className="rounded-2xl border border-border bg-surface/80 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-[15px] font-semibold leading-snug text-foreground">
                      {it.title || '无标题'}
                    </h3>
                    {href && (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                      >
                        原文 <AppIcon icon={ArrowUpRight01Icon} className="size-3" />
                      </a>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    {it.author && <span>{it.author}</span>}
                    {it.published_at && <span>{formatRelTime(it.published_at)}</span>}
                  </div>
                  {html && (
                    <div
                      className="reader-prose mt-3"
                      dangerouslySetInnerHTML={{ __html: html }}
                    />
                  )}
                </article>
              )
            })
          )}
        </div>

        <GlassDialogFooter>
          <GlassDialogClose variant="solid">关闭</GlassDialogClose>
        </GlassDialogFooter>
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
    { label: 'RSS 2.0', url: rss },
    { label: 'Atom 1.0', url: atom },
    { label: 'JSON Feed 1.1', url: json },
    { label: '阅读器直达 (feed://)', url: feedScheme },
  ]

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="!w-[min(34rem,calc(100%-2rem))]">
        <GlassDialogTitle>订阅格式 · {source.name}</GlassDialogTitle>
        <GlassDialogDescription>支持所有标准 RSS 阅读器与客户端直连。</GlassDialogDescription>
        <div className="min-h-0 flex-1 overflow-y-auto thin-scroll space-y-2.5">
          {entries.map((entry) => (
            <div key={entry.label} className="space-y-1">
              <div className="text-xs font-medium opacity-75">{entry.label}</div>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={entry.url}
                  onFocus={(e) => e.currentTarget.select()}
                  className="h-10 min-w-0 flex-1 rounded-full border border-border-strong bg-surface/80 px-3.5 font-mono text-xs text-foreground outline-none"
                />
                <GlassButton
                  size="md"
                  material="tinted"
                  className={GLASS.subtle}
                  icon={<AppIcon icon={Copy01Icon} />}
                  onClick={() => copyText(entry.url, `已复制 ${entry.label}`)}
                >
                  复制
                </GlassButton>
              </div>
            </div>
          ))}
        </div>
        <GlassDialogFooter>
          <GlassDialogClose>关闭</GlassDialogClose>
          <GlassDialogClose
            variant="solid"
            onClick={() => window.open(rss, '_blank', 'noopener,noreferrer')}
          >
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
        <div className="min-h-0 flex-1 overflow-y-auto thin-scroll space-y-3">
          <div className="space-y-1">
            <div className="text-xs font-medium opacity-75">Source ID</div>
            <div className="flex items-center gap-2">
              <input readOnly value={source.id} className="h-10 min-w-0 flex-1 rounded-full border border-border-strong bg-surface/80 px-3.5 font-mono text-xs text-foreground outline-none" />
              <GlassButton size="md" material="tinted" className={GLASS.subtle} onClick={() => copyText(source.id, '已复制 ID')}>
                复制
              </GlassButton>
            </div>
          </div>
          {source.push_token && (
            <div className="space-y-1">
              <div className="text-xs font-medium opacity-75">Push Token</div>
              <div className="flex items-center gap-2">
                <input readOnly value={source.push_token} className="h-10 min-w-0 flex-1 rounded-full border border-border-strong bg-surface/80 px-3.5 font-mono text-xs text-foreground outline-none" />
                <GlassButton size="md" material="tinted" className={GLASS.subtle} onClick={() => copyText(source.push_token || '', '已复制 Token')}>
                  复制
                </GlassButton>
              </div>
            </div>
          )}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium opacity-75">Webhook 示例</span>
              <button
                type="button"
                onClick={() => copyText(curlCmd, '已复制 curl 示例')}
                className="text-xs text-ring hover:underline"
              >
                复制命令
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl border border-border bg-code p-3 font-mono text-[11px] leading-relaxed text-foreground">
              {curlCmd}
            </pre>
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

        <div className="min-h-0 flex-1 overflow-y-auto thin-scroll space-y-4 pr-1">
          <FieldRow label="订阅名称">
            <GlassInput size="md" value={name} onValueChange={setName} clearLabel="清空" className="w-full" />
          </FieldRow>

          {source.type === 'web' && (
            <FieldRow label="刷新间隔（分钟）" hint="1–1440 分钟">
              <GlassInput
                size="md"
                type="number"
                min={1}
                max={1440}
                value={pollMin}
                onValueChange={setPollMin}
                clearable={false}
                className="w-full"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_POLL_MINS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPollMin(String(m))}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                      String(m) === pollMin
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-border bg-surface text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {m < 60 ? `${m}m` : `${m / 60}h`}
                  </button>
                ))}
              </div>
            </FieldRow>
          )}

          <div className="divide-y divide-border rounded-2xl border border-border bg-surface/70 px-3.5 py-1">
            <SettingToggleRow
              label="自动更新"
              control={<Switch size="sm" label="" checked={enabled} onChange={setEnabled} />}
            />
            <SettingToggleRow
              label="全文抓取"
              control={<Switch size="sm" label="" checked={fullText} onChange={setFullText} />}
            />
            <SettingToggleRow
              label="防盗链图片中转"
              control={<Switch size="sm" label="" checked={proxyMedia} onChange={setProxyMedia} />}
            />
            <SettingToggleRow
              label="规则自动自愈"
              control={<Switch size="sm" label="" checked={autoHeal} onChange={setAutoHeal} />}
            />
          </div>

          <details className="rounded-2xl border border-border bg-surface/70 px-3.5 py-2.5">
            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-foreground">
              <span>智能翻译配置</span>
              <Pill tone={trEnabled ? 'ok' : 'neutral'}>{trEnabled ? '已启用' : '未启用'}</Pill>
            </summary>
            <div className="mt-3 space-y-3 border-t border-border pt-3">
              <SettingToggleRow
                label="启用此订阅翻译"
                control={<Switch size="sm" label="" checked={trEnabled} onChange={setTrEnabled} />}
              />
              <SettingToggleRow
                label="同时翻译正文与摘要"
                control={<Switch size="sm" label="" checked={trBody} onChange={setTrBody} />}
              />
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-muted-foreground">呈现方式</div>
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
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <GlassSelect
                  label="目标语言"
                  value={trLang}
                  onValueChange={(v) => v && setTrLang(v)}
                  options={[...LANG_OPTIONS]}
                  className="w-full"
                />
                <GlassSelect
                  label="翻译引擎"
                  value={trEngine}
                  onValueChange={(v) => setTrEngine(v ?? '')}
                  options={engineOptions}
                  className="w-full"
                />
              </div>
            </div>
          </details>

          <details className="rounded-2xl border border-border bg-surface/70 px-3.5 py-2.5">
            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-foreground">
              <span>网络出口策略</span>
              <span className="text-[11px] text-muted-foreground">{egress || '默认直连'}</span>
            </summary>
            <div className="mt-3 space-y-2 border-t border-border pt-3">
              <GlassInput
                size="md"
                value={egress}
                onValueChange={setEgress}
                placeholder="direct / residential / proxy:socks5://..."
                clearLabel="清空"
                className="w-full"
              />
            </div>
          </details>

          {source.type === 'web' && (
            <div className="flex items-center justify-between rounded-2xl border border-border bg-surface/70 px-3.5 py-2.5">
              <span className="text-xs text-muted-foreground">抓取异常时可尝试重新生成规则</span>
              <GlassButton
                size="sm"
                material="tinted"
                className={GLASS.subtle}
                icon={<AppIcon icon={Wrench01Icon} />}
                disabled={healing}
                onClick={handleHeal}
              >
                {healing ? '修复中…' : '自动修复'}
              </GlassButton>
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

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="!w-[min(44rem,calc(100%-2rem))]">
        <GlassDialogTitle>规则编辑 · v{source.recipe_version || 1}</GlassDialogTitle>
        <GlassDialogDescription>{source.name}</GlassDialogDescription>

        <div className="min-h-0 flex-1 overflow-y-auto thin-scroll space-y-4 pr-1">
          <textarea
            value={yaml}
            onChange={(e) => setYaml(e.target.value)}
            rows={12}
            spellCheck={false}
            className="plain-textarea font-mono text-xs"
            placeholder="YAML 抽取规则"
          />

          {versions.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium opacity-75">历史版本</div>
              <div className="space-y-1.5">
                {versions.map((v) => (
                  <div
                    key={v.version}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface/75 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-mono font-semibold">v{v.version}</span>
                      {v.reason && <span className="ml-2 text-muted-foreground">{v.reason}</span>}
                      {v.created_at && <span className="ml-2 text-faint">{formatRelTime(v.created_at)}</span>}
                    </div>
                    <GlassButton
                      size="sm"
                      material="tinted"
                      className={GLASS.subtle}
                      disabled={rolling === v.version}
                      onClick={() => rollback(v.version)}
                    >
                      {rolling === v.version ? '回滚中…' : '回滚'}
                    </GlassButton>
                  </div>
                ))}
              </div>
            </div>
          )}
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
