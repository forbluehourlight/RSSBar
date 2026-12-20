import { useEffect, useMemo, useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BookOpen01Icon,
  CpuIcon,
  Delete02Icon,
  Edit02Icon,
  LanguageCircleIcon,
  Plug01Icon,
  PlusSignIcon,
  RefreshIcon,
  RssIcon,
  Search01Icon,
  Settings02Icon,
  StarIcon,
  TranslateIcon,
} from '@/components/Icons'
import { ConfirmDialog } from '@/components/GlobalModals'
import {
  Chip,
  Collapse,
  CopyField,
  Disclosure,
  EmptyState,
  FieldRow,
  GLASS,
  IconButton,
  InlineAlert,
  KeyValue,
  KeyValueList,
  Meter,
  PageHeader,
  Panel,
  Pill,
  QuietButton,
  Ring,
  Section,
  SectionLabel,
  SelectField,
  SettingToggleRow,
  ShareBar,
  StatTile,
  TextInput,
} from '@/components/ui'
import { api, LANG_OPTIONS, langLabel, LLM_PRESETS, SCOPE_OPTIONS } from '@/lib/api'
import { hostOf } from '@/lib/sanitize'
import type { Source, Translator, TranslatorTestResult } from '@/lib/types'

const OPTIMIZED_RE = /(x\.com|twitter\.com|telegram\.me|telegram\.dog|telegram:\/\/|tg:\/\/|\/\/(?:www\.)?t\.me(?:\/|$)|wechat:\/\/|mp\.weixin\.qq\.com|xiaohongshu\.com|zhihu\.com|bsky\.app)/i

const PROVIDER_LABELS: Record<Translator['provider'], string> = {
  llm: '大模型',
  deepl: 'DeepL',
  google: 'Google',
  azure: 'Azure',
}

interface TranslatePanelProps {
  translators: Translator[]
  sources: Source[]
  publicURL: string
  onRefreshAll: () => Promise<void>
  onOpenReader: (src: Source) => void
  onJumpImportWithTranslate: () => void
}

async function runConcurrent<T>(items: T[], limit: number, worker: (item: T, idx: number) => Promise<void>) {
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      await worker(items[i], i)
    }
  })
  await Promise.all(runners)
}

export function TranslatePanel({
  translators,
  sources,
  publicURL,
  onRefreshAll,
  onOpenReader,
  onJumpImportWithTranslate,
}: TranslatePanelProps) {
  const [subView, setSubView] = useState<'rules' | 'engines'>('rules')

  // --- Rules filter, search, pagination, selection ---
  const [srcQuery, setSrcQuery] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'enabled' | 'disabled'>('all')
  const [groupFilter, setGroupFilter] = useState<'all' | 'web' | 'imported' | 'social' | 'special'>('all')
  const [pageSize, setPageSize] = useState(20)
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // Batch settings toolbar
  const [batchMode, setBatchMode] = useState<'bilingual' | 'translated_only'>('bilingual')
  const [batchLang, setBatchLang] = useState('zh-CN')
  const [batchEngine, setBatchEngine] = useState('')
  const [batchScope, setBatchScope] = useState('1')
  const [batchBusy, setBatchBusy] = useState('')

  // Per-row busy indicators
  const [togglingIds, setTogglingIds] = useState<Set<string>>(new Set())
  const [translatingIds, setTranslatingIds] = useState<Set<string>>(new Set())

  // Single-source config modal
  const [inspectSource, setInspectSource] = useState<Source | null>(null)
  const [insEnabled, setInsEnabled] = useState(true)
  const [insMode, setInsMode] = useState<'bilingual' | 'translated_only'>('bilingual')
  const [insLang, setInsLang] = useState('zh-CN')
  const [insEngine, setInsEngine] = useState('')
  const [insBody, setInsBody] = useState(true)

  // Engine editor modal
  const [engineModalOpen, setEngineModalOpen] = useState(false)
  const [editId, setEditId] = useState('')
  const [provider, setProvider] = useState<Translator['provider']>('llm')
  const [name, setName] = useState('')
  const [defaultLang, setDefaultLang] = useState('zh-CN')
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [region, setRegion] = useState('')
  const [systemPrompt, setSystemPrompt] = useState('')
  const [isDefault, setIsDefault] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<TranslatorTestResult | null>(null)
  const [busyEngineId, setBusyEngineId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Translator | null>(null)

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQ(srcQuery.trim().toLowerCase())
      setPage(1)
    }, 120)
    return () => window.clearTimeout(t)
  }, [srcQuery])

  useEffect(() => {
    setPage(1)
  }, [statusFilter, groupFilter, pageSize])

  // Drop stale selected IDs when source list changes
  useEffect(() => {
    const valid = new Set(sources.map((s) => s.id))
    setSelectedIds((prev) => {
      let changed = false
      const next = new Set<string>()
      for (const id of prev) {
        if (valid.has(id)) next.add(id)
        else changed = true
      }
      return changed ? next : prev
    })
  }, [sources])

  const defaultEngine = useMemo(
    () => translators.find((t) => t.is_default) || translators[0] || null,
    [translators],
  )
  const engineMap = useMemo(() => new Map(translators.map((t) => [t.id, t])), [translators])
  const engineOptions = useMemo(
    () => [
      { value: '', label: defaultEngine ? `默认 (${defaultEngine.name})` : '默认引擎' },
      ...translators.map((t) => ({ value: t.id, label: `${t.name} (${PROVIDER_LABELS[t.provider]})` })),
    ],
    [translators, defaultEngine],
  )

  const enabledCount = useMemo(() => sources.filter((s) => s.translation?.enabled).length, [sources])

  const filteredSources = useMemo(() => {
    return sources.filter((s) => {
      const on = Boolean(s.translation?.enabled)
      if (statusFilter === 'enabled' && !on) return false
      if (statusFilter === 'disabled' && on) return false

      if (groupFilter !== 'all') {
        const isImp = (s.tags || []).includes('imported-rss')
        const isSoc = OPTIMIZED_RE.test(s.url || '')
        const isSpec = s.type === 'newsletter' || s.type === 'push'
        if (groupFilter === 'imported' && !isImp) return false
        if (groupFilter === 'social' && !isSoc) return false
        if (groupFilter === 'special' && !isSpec) return false
        if (groupFilter === 'web' && (isImp || isSoc || isSpec)) return false
      }

      if (debouncedQ) {
        const hay = `${s.name} ${s.url || ''} ${s.slug} ${(s.tags || []).join(' ')}`.toLowerCase()
        if (!hay.includes(debouncedQ)) return false
      }
      return true
    })
  }, [sources, statusFilter, groupFilter, debouncedQ])

  const totalPages = Math.max(1, Math.ceil(filteredSources.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageStart = (safePage - 1) * pageSize
  const pageItems = useMemo(
    () => filteredSources.slice(pageStart, pageStart + pageSize),
    [filteredSources, pageStart, pageSize],
  )

  const allPageSelected = pageItems.length > 0 && pageItems.every((s) => selectedIds.has(s.id))
  const base = (publicURL || location.origin).replace(/\/$/, '')

  // --- Single source handlers ---
  const openInspector = (s: Source) => {
    const tr = s.translation
    setInspectSource(s)
    setInsEnabled(Boolean(tr?.enabled))
    setInsMode(tr?.mode === 'translated_only' ? 'translated_only' : 'bilingual')
    setInsLang(tr?.target_lang || defaultEngine?.default_target_lang || 'zh-CN')
    setInsEngine(tr?.translator_id || '')
    setInsBody(tr?.translate_body !== false)
  }

  const saveInspector = async () => {
    if (!inspectSource) return
    await api(`/api/v1/sources/${inspectSource.id}/translation`, {
      method: 'PUT',
      body: JSON.stringify({
        enabled: insEnabled,
        translator_id: insEngine,
        target_lang: insLang,
        mode: insMode,
        translate_body: insBody,
      }),
    })
    toast.success(`已保存「${inspectSource.name}」翻译规则`)
    setInspectSource(null)
    await onRefreshAll()
  }

  const quickToggleSource = async (s: Source, nextEnabled: boolean) => {
    setTogglingIds((prev) => new Set(prev).add(s.id))
    const cur = s.translation
    try {
      await api(`/api/v1/sources/${s.id}/translation`, {
        method: 'PUT',
        body: JSON.stringify({
          enabled: nextEnabled,
          translator_id: cur?.translator_id || '',
          target_lang: cur?.target_lang || defaultEngine?.default_target_lang || 'zh-CN',
          mode: cur?.mode === 'translated_only' ? 'translated_only' : 'bilingual',
          translate_body: cur?.translate_body !== false,
        }),
      })
      await onRefreshAll()
    } catch (err) {
      toast.error((err as Error).message || '切换失败')
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev)
        next.delete(s.id)
        return next
      })
    }
  }

  const triggerSourceTranslate = async (s: Source) => {
    setTranslatingIds((prev) => new Set(prev).add(s.id))
    try {
      const res = await api<{ translated?: number; failed?: number; errors?: string[] }>(
        `/api/v1/sources/${s.id}/translate`,
        { method: 'POST', body: JSON.stringify({ limit: 15, force: false }) },
      )
      if (res.failed && !res.translated) {
        toast.error(res.errors?.[0] || '翻译失败')
      } else {
        toast.success(`「${s.name}」已翻译 ${res.translated ?? 0} 篇`)
      }
      await onRefreshAll()
    } catch (err) {
      toast.error((err as Error).message || '翻译失败')
    } finally {
      setTranslatingIds((prev) => {
        const next = new Set(prev)
        next.delete(s.id)
        return next
      })
    }
  }

  // --- Batch handlers (scales smoothly to thousands of feeds) ---
  const applyBatchConfig = async (enable: boolean) => {
    const ids = Array.from(selectedIds)
    if (!ids.length) return
    let done = 0
    let failed = 0
    setBatchBusy(`${enable ? '应用' : '关闭'} 0/${ids.length}`)
    try {
      await runConcurrent(ids, 6, async (id) => {
        try {
          const existing = sources.find((s) => s.id === id)?.translation
          await api(`/api/v1/sources/${id}/translation`, {
            method: 'PUT',
            body: JSON.stringify(
              enable
                ? {
                    enabled: true,
                    translator_id: batchEngine,
                    target_lang: batchLang,
                    mode: batchMode,
                    translate_body: batchScope === '1',
                  }
                : {
                    enabled: false,
                    translator_id: existing?.translator_id || '',
                    target_lang: existing?.target_lang || 'zh-CN',
                    mode: existing?.mode || 'bilingual',
                    translate_body: existing?.translate_body !== false,
                  },
            ),
          })
        } catch {
          failed++
        } finally {
          done++
          setBatchBusy(`${enable ? '应用' : '关闭'} ${done}/${ids.length}`)
        }
      })
      toast.success(
        `${enable ? '已批量启用' : '已批量关闭'} ${ids.length - failed} 个订阅${failed ? `（失败 ${failed}）` : ''}`,
      )
      setSelectedIds(new Set())
      await onRefreshAll()
    } finally {
      setBatchBusy('')
    }
  }

  const runBatchTranslateNow = async () => {
    const targets = sources.filter((s) => selectedIds.has(s.id) && s.translation?.enabled)
    if (!targets.length) {
      toast.warning('所选订阅中暂无已启用翻译的条目，请先点击「批量启用」')
      return
    }
    let done = 0
    let totalTranslated = 0
    setBatchBusy(`翻译 0/${targets.length}`)
    try {
      await runConcurrent(targets, 3, async (s) => {
        try {
          const res = await api<{ translated?: number }>(`/api/v1/sources/${s.id}/translate`, {
            method: 'POST',
            body: JSON.stringify({ limit: 10, force: false }),
          })
          totalTranslated += res.translated ?? 0
        } catch {
          // continue remaining sources
        } finally {
          done++
          setBatchBusy(`翻译 ${done}/${targets.length}`)
        }
      })
      toast.success(`批量翻译完成：共处理 ${targets.length} 个源，译出 ${totalTranslated} 篇`)
      await onRefreshAll()
    } finally {
      setBatchBusy('')
    }
  }

  // --- Engine modal handlers ---
  const openAddEngine = () => {
    setEditId('')
    setProvider('llm')
    setName('')
    setDefaultLang('zh-CN')
    setBaseUrl('')
    setModel('')
    setApiKey('')
    setRegion('')
    setSystemPrompt('')
    setIsDefault(translators.length === 0)
    setTestResult(null)
    setEngineModalOpen(true)
  }

  const openEditEngine = (tr: Translator) => {
    setEditId(tr.id)
    setProvider(tr.provider)
    setName(tr.name)
    setDefaultLang(tr.default_target_lang || 'zh-CN')
    setBaseUrl(tr.base_url || '')
    setModel(tr.model || '')
    setApiKey('')
    setRegion('')
    setSystemPrompt(tr.system_prompt || '')
    setIsDefault(Boolean(tr.is_default))
    setTestResult(null)
    setEngineModalOpen(true)
  }

  const runEngineTest = async (engineId?: string) => {
    if (engineId) setBusyEngineId(engineId)
    else setTesting(true)
    setTestResult(null)
    try {
      const payload = engineId
        ? { translator_id: engineId }
        : {
            translator_id: editId || undefined,
            provider,
            base_url: baseUrl.trim() || undefined,
            model: model.trim() || undefined,
            api_key: apiKey.trim() || undefined,
            region: region.trim() || undefined,
            target_lang: defaultLang,
            system_prompt: systemPrompt.trim() || undefined,
          }
      const res = await api<TranslatorTestResult>('/api/v1/translators/test', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (!engineId) setTestResult(res)
      if (res.ok) toast.success(`连通正常 (${res.latency_ms || 0}ms)：${res.sample_out || ''}`)
      else toast.error(res.error || '连接失败')
    } catch (err) {
      toast.error((err as Error).message || '测试请求失败')
    } finally {
      setTesting(false)
      setBusyEngineId(null)
    }
  }

  const saveEngine = async () => {
    if (!name.trim()) {
      toast.warning('请填写引擎名称')
      throw new Error('missing_name')
    }
    await api('/api/v1/translators', {
      method: 'POST',
      body: JSON.stringify({
        id: editId || undefined,
        name: name.trim(),
        provider,
        base_url: baseUrl.trim() || undefined,
        model: model.trim() || undefined,
        api_key: apiKey.trim() || undefined,
        region: region.trim() || undefined,
        default_target_lang: defaultLang,
        system_prompt: systemPrompt.trim() || undefined,
        is_default: isDefault,
      }),
    })
    toast.success(editId ? '已更新翻译引擎' : '已保存翻译引擎')
    setEngineModalOpen(false)
    await onRefreshAll()
  }

  const quickAddGoogle = async () => {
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
      await onRefreshAll()
    } catch (err) {
      toast.error((err as Error).message || '添加失败')
    }
  }

  const setDefaultEngine = async (id: string) => {
    setBusyEngineId(id)
    try {
      await api(`/api/v1/translators/${id}/default`, { method: 'POST' })
      toast.success('已设为默认引擎')
      await onRefreshAll()
    } catch (err) {
      toast.error((err as Error).message || '设置失败')
    } finally {
      setBusyEngineId(null)
    }
  }

  const deleteEngine = async () => {
    if (!deleteTarget) return
    await api(`/api/v1/translators/${deleteTarget.id}`, { method: 'DELETE' })
    toast.success(`已删除「${deleteTarget.name}」`)
    setDeleteTarget(null)
    await onRefreshAll()
  }

  // --- Presentation-only derived values (KPIs, filter counts) ---
  const enabledSources = useMemo(() => sources.filter((s) => s.translation?.enabled), [sources])
  const onlyCount = useMemo(
    () => enabledSources.filter((s) => s.translation?.mode === 'translated_only').length,
    [enabledSources],
  )
  const bilingualCount = enabledSources.length - onlyCount
  const langStats = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of enabledSources) {
      const l = s.translation?.target_lang || defaultEngine?.default_target_lang || 'zh-CN'
      m.set(l, (m.get(l) || 0) + 1)
    }
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1])
  }, [enabledSources, defaultEngine])
  const enabledPct = sources.length ? Math.round((enabledCount / sources.length) * 100) : 0

  const matchesQuery = (s: Source) =>
    !debouncedQ || `${s.name} ${s.url || ''} ${s.slug} ${(s.tags || []).join(' ')}`.toLowerCase().includes(debouncedQ)
  const matchesStatus = (s: Source) => {
    const on = Boolean(s.translation?.enabled)
    return statusFilter === 'all' || (statusFilter === 'enabled' ? on : !on)
  }
  const statusCounts = useMemo(() => {
    const pool = sources.filter((s) => matchesGroup(s, groupFilter) && matchesQuery(s))
    const on = pool.filter((s) => s.translation?.enabled).length
    return { all: pool.length, enabled: on, disabled: pool.length - on }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sources, groupFilter, debouncedQ])
  const groupCounts = useMemo(() => {
    const pool = sources.filter((s) => matchesStatus(s) && matchesQuery(s))
    const out = {} as Record<GroupKey, number>
    for (const g of GROUPS) out[g.value] = pool.filter((s) => matchesGroup(s, g.value)).length
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sources, statusFilter, debouncedQ])

  const selectPage = (next: boolean) => {
    setSelectedIds((prev) => {
      const copy = new Set(prev)
      for (const s of pageItems) {
        if (next) copy.add(s.id)
        else copy.delete(s.id)
      }
      return copy
    })
  }

  const primaryAction =
    subView === 'rules' ? (
      <GlassButton
        aria-label="导入外部 RSS 翻译"
        size="sm"
        material="tinted"
        className={GLASS.primary}
        icon={<AppIcon icon={PlusSignIcon} />}
        iconPosition="start"
        onClick={onJumpImportWithTranslate}
      >
        导入翻译 RSS
      </GlassButton>
    ) : (
      <GlassButton
        aria-label="添加翻译引擎"
        size="sm"
        material="tinted"
        className={GLASS.primary}
        icon={<AppIcon icon={PlusSignIcon} />}
        iconPosition="start"
        onClick={openAddEngine}
      >
        添加引擎
      </GlassButton>
    )

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<AppIcon icon={TranslateIcon} />}
        title="翻译"
        description="接入翻译引擎，按订阅输出双语对照或仅译文的 RSS"
        meta={
          defaultEngine ? (
            <Pill tone="ok" dot>
              默认 · {defaultEngine.name}
            </Pill>
          ) : (
            <Pill tone="warn" dot>
              未配置引擎
            </Pill>
          )
        }
        actions={
          <>
            <IconButton aria-label="刷新数据" variant="outline" onClick={() => void onRefreshAll()}>
              <AppIcon icon={RefreshIcon} />
            </IconButton>
            {subView === 'rules' ? (
              <QuietButton onClick={openAddEngine}>
                <AppIcon icon={CpuIcon} />
                添加引擎
              </QuietButton>
            ) : (
              <QuietButton onClick={onJumpImportWithTranslate}>
                <AppIcon icon={RssIcon} />
                导入翻译 RSS
              </QuietButton>
            )}
            {primaryAction}
          </>
        }
      />

      {/* ── KPI strip ── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatTile
          i={0}
          label="翻译引擎"
          icon={<AppIcon icon={CpuIcon} />}
          value={translators.length}
          unit="个"
          hint={defaultEngine ? `默认 ${defaultEngine.name}` : '尚未配置'}
          onClick={() => setSubView('engines')}
          visual={
            translators.length > 0 ? (
              <div className="flex -space-x-1.5">
                {translators.slice(0, 3).map((t) => (
                  <ProviderBadge key={t.id} provider={t.provider} small active={t.is_default} />
                ))}
              </div>
            ) : undefined
          }
        />
        <StatTile
          i={1}
          label="已开启翻译的订阅"
          icon={<AppIcon icon={RssIcon} />}
          value={enabledCount}
          unit={`/ ${sources.length}`}
          hint={sources.length ? `覆盖 ${enabledPct}% 的订阅` : '暂无订阅'}
          onClick={() => setSubView('rules')}
          visual={
            <Ring value={enabledPct} size={44} stroke={5} tone="accent">
              {`${enabledPct}%`}
            </Ring>
          }
        />
        <StatTile
          i={2}
          label="双语 / 仅译文"
          icon={<AppIcon icon={TranslateIcon} />}
          value={`${bilingualCount} / ${onlyCount}`}
          hint={enabledSources.length ? '按已开启翻译的订阅统计' : '开启翻译后显示分布'}
          visual={
            <div className="w-20 space-y-1.5 sm:w-24">
              <ShareBar
                segments={[
                  { value: bilingualCount, tone: 'accent', label: '双语' },
                  { value: onlyCount, tone: 'ok', label: '仅译文' },
                ]}
              />
              <div className="flex justify-between text-[10px] text-faint">
                <span className="inline-flex items-center gap-1">
                  <span className="size-1.5 rounded-full bg-accent" />
                  双语
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-1.5 rounded-full bg-ok" />
                  译文
                </span>
              </div>
            </div>
          }
        />
        <StatTile
          i={3}
          label="目标语言"
          icon={<AppIcon icon={LanguageCircleIcon} />}
          value={langStats.length}
          unit="种"
          hint={
            langStats.length
              ? langStats
                  .slice(0, 3)
                  .map(([l, c]) => `${langLabel(l)} ${c}`)
                  .join(' · ')
              : `引擎默认 ${langLabel(defaultEngine?.default_target_lang)}`
          }
          visual={
            langStats.length > 0 ? (
              <div className="w-14 space-y-1">
                {langStats.slice(0, 3).map(([l, c], idx) => (
                  <Meter key={l} value={c} max={enabledSources.length} height={4} tone={idx === 0 ? 'accent' : 'neutral'} />
                ))}
              </div>
            ) : undefined
          }
        />
      </div>

      {/* ── Zero-engine nudge ── */}
      {translators.length === 0 && (
        <InlineAlert
          tone="warn"
          title="尚未配置翻译引擎"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <QuietButton variant="solid" size="xs" onClick={quickAddGoogle}>
                一键启用 Google 免密
              </QuietButton>
              <QuietButton size="xs" onClick={openAddEngine}>
                添加 API 引擎
              </QuietButton>
            </div>
          }
        >
          可一键启用免费 Google 免密通道，或接入 DeepSeek / DeepL / Azure。
        </InlineAlert>
      )}

      {/* ── Area switch ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-full overflow-x-auto no-scrollbar">
          <GlassTabs
            aria-label="翻译功能分区"
            size="md"
            value={subView}
            onValueChange={setSubView}
            options={[
              { value: 'rules', label: `订阅翻译 ${enabledCount}/${sources.length}` },
              { value: 'engines', label: `翻译引擎 ${translators.length}` },
            ]}
          />
        </div>
        <span className="text-xs text-muted-foreground">
          {subView === 'rules' ? '勾选多条订阅可批量应用策略' : '删除引擎后，绑定它的订阅回退到默认引擎'}
        </span>
      </div>

      {/* ══════════════════ AREA 1: SOURCES TRANSLATION LIST ══════════════════ */}
      {subView === 'rules' && (
        <div key="rules" className="anim-rise">
          <Panel padding="none" className="overflow-hidden">
            {/* Toolbar */}
            <div className="hairline-b space-y-3 px-4 py-3.5 sm:px-5">
              <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
                <div className="max-w-full overflow-x-auto no-scrollbar">
                  <GlassTabs
                    aria-label="翻译状态筛选"
                    size="sm"
                    value={statusFilter}
                    onValueChange={setStatusFilter}
                    options={[
                      { value: 'all', label: `全部 ${statusCounts.all}` },
                      { value: 'enabled', label: `已启用 ${statusCounts.enabled}` },
                      { value: 'disabled', label: `未启用 ${statusCounts.disabled}` },
                    ]}
                  />
                </div>
                <TextInput
                  size="sm"
                  value={srcQuery}
                  onValueChange={setSrcQuery}
                  start={<AppIcon icon={Search01Icon} />}
                  placeholder="搜索订阅名称、域名或标签…"
                  wrapperClassName="w-full md:w-72"
                  aria-label="搜索订阅"
                />
              </div>
              <div className="fade-x -mx-1 max-w-[calc(100%+0.5rem)] overflow-x-auto no-scrollbar px-1">
                <div className="flex w-max items-center gap-2" role="group" aria-label="来源分类">
                  {GROUPS.map((g) => (
                    <Chip key={g.value} active={groupFilter === g.value} onClick={() => setGroupFilter(g.value)}>
                      {g.label}
                      <span className={`tabular ${groupFilter === g.value ? 'opacity-70' : 'text-faint'}`}>
                        {groupCounts[g.value]}
                      </span>
                    </Chip>
                  ))}
                </div>
              </div>
            </div>

            {/* Batch bar — unfolds when ≥1 source is selected */}
            <Collapse open={selectedIds.size > 0}>
              <div className="hairline-b flex flex-col gap-2.5 bg-accent-soft px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <Pill tone="accent" dot>
                    已选 {selectedIds.size} 项
                  </Pill>
                  {filteredSources.length > selectedIds.size && (
                    <button
                      type="button"
                      onClick={() => setSelectedIds(new Set(filteredSources.map((s) => s.id)))}
                      className="font-medium text-accent hover:underline"
                    >
                      全选筛选全部 {filteredSources.length} 项
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set())}
                    className="ml-auto text-muted-foreground transition-colors hover:text-foreground"
                  >
                    取消
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <SelectField
                    size="sm"
                    aria-label="批量模式"
                    value={batchMode}
                    onValueChange={(v) => setBatchMode(v as 'bilingual' | 'translated_only')}
                    options={[
                      { value: 'bilingual', label: '双语对照' },
                      { value: 'translated_only', label: '仅译文' },
                    ]}
                    className="w-28"
                  />
                  <SelectField
                    size="sm"
                    aria-label="批量语言"
                    value={batchLang}
                    onValueChange={setBatchLang}
                    options={LANG_OPTIONS}
                    className="w-28"
                  />
                  <SelectField
                    size="sm"
                    aria-label="批量引擎"
                    value={batchEngine}
                    onValueChange={setBatchEngine}
                    options={engineOptions}
                    className="max-w-48 min-w-36"
                  />
                  <SelectField
                    size="sm"
                    aria-label="批量范围"
                    value={batchScope}
                    onValueChange={setBatchScope}
                    options={SCOPE_OPTIONS}
                    className="w-32"
                  />
                  <GlassButton
                    aria-label="批量启用并应用"
                    size="sm"
                    material="tinted"
                    className={GLASS.accent}
                    disabled={Boolean(batchBusy)}
                    onClick={() => void applyBatchConfig(true)}
                  >
                    {batchBusy || '批量应用'}
                  </GlassButton>
                  <QuietButton disabled={Boolean(batchBusy)} onClick={() => void applyBatchConfig(false)}>
                    批量关闭
                  </QuietButton>
                  <QuietButton disabled={Boolean(batchBusy)} onClick={() => void runBatchTranslateNow()}>
                    <AppIcon icon={TranslateIcon} />
                    立即翻译
                  </QuietButton>
                </div>
              </div>
            </Collapse>

            {filteredSources.length === 0 ? (
              <div className="p-4 sm:p-5">
                <EmptyState
                  icon={<AppIcon icon={sources.length === 0 ? RssIcon : Search01Icon} />}
                  title={sources.length === 0 ? '暂无订阅源' : '无匹配订阅'}
                  hint={sources.length === 0 ? '先在「总览」添加或导入 RSS 订阅，再在此按需配置翻译。' : '调整搜索词或筛选条件。'}
                />
              </div>
            ) : (
              <div>
                {/* Column header */}
                <div className={`${ROW_GRID} hairline-b px-4 py-2 text-[11px] font-medium text-faint sm:px-5`}>
                  <div className="flex items-center">
                    <Checkbox size="sm" label="" checked={allPageSelected} onChange={selectPage} />
                  </div>
                  <span>启用</span>
                  <span>订阅源</span>
                  <span className="hidden md:block">当前策略</span>
                  <span className="text-right">操作</span>
                </div>

                {/* Rows */}
                <div
                  key={`${safePage}|${statusFilter}|${groupFilter}|${pageSize}`}
                  className="stagger divide-y divide-border"
                >
                  {pageItems.map((s) => {
                    const tr = s.translation
                    const enabled = Boolean(tr?.enabled)
                    const checked = selectedIds.has(s.id)
                    const engName = tr?.translator_id
                      ? engineMap.get(tr.translator_id)?.name || '已指定引擎'
                      : defaultEngine?.name || '默认引擎'
                    const modeTxt = tr?.mode === 'translated_only' ? '仅译文' : '双语'
                    const scopeTxt = tr?.translate_body === false ? '仅标题' : '标题+正文'
                    const domain = hostOf(s.url) || s.inbound_address || s.slug
                    const isTranslating = translatingIds.has(s.id)

                    return (
                      <div
                        key={s.id}
                        className={`${ROW_GRID} min-h-[56px] px-4 py-2.5 transition-colors sm:px-5 ${
                          checked ? 'bg-accent-soft' : 'hover:bg-muted'
                        }`}
                      >
                        <div className="flex items-center">
                          <Checkbox
                            size="sm"
                            label=""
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

                        <div className="flex items-center">
                          <Switch
                            size="sm"
                            label=""
                            disabled={togglingIds.has(s.id)}
                            checked={enabled}
                            onChange={(next) => void quickToggleSource(s, next)}
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-medium text-foreground">{s.name}</div>
                          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-faint">
                            <span className="truncate font-mono">{domain}</span>
                            {enabled && (
                              <span className="flex shrink-0 items-center gap-1 md:hidden">
                                <Pill tone="accent">{modeTxt}</Pill>
                                <Pill>{langLabel(tr?.target_lang)}</Pill>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="hidden min-w-0 items-center gap-1.5 md:flex">
                          {enabled ? (
                            <>
                              <Pill tone={tr?.mode === 'translated_only' ? 'ok' : 'accent'}>{modeTxt}</Pill>
                              <Pill>{langLabel(tr?.target_lang)}</Pill>
                              <span className="min-w-0 truncate text-xs text-muted-foreground">
                                {engName} · {scopeTxt}
                              </span>
                            </>
                          ) : (
                            <span className="text-xs text-faint">未启用</span>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center justify-end gap-1">
                          {enabled && (
                            <IconButton
                              aria-label={isTranslating ? `正在翻译 ${s.name}` : `立即翻译 ${s.name}`}
                              disabled={isTranslating}
                              onClick={() => void triggerSourceTranslate(s)}
                            >
                              <AppIcon icon={isTranslating ? RefreshIcon : TranslateIcon} className={isTranslating ? 'spin' : undefined} />
                            </IconButton>
                          )}
                          <IconButton aria-label={`配置 ${s.name}`} variant="outline" onClick={() => openInspector(s)}>
                            <AppIcon icon={Settings02Icon} />
                          </IconButton>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Pagination footer */}
                <div className="hairline-t flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
                  <span className="tabular">
                    第 {pageStart + 1}–{Math.min(pageStart + pageSize, filteredSources.length)} 项，共{' '}
                    {filteredSources.length} 项
                  </span>
                  <div className="flex items-center gap-2">
                    <SelectField
                      size="sm"
                      aria-label="每页数量"
                      value={String(pageSize)}
                      onValueChange={(v) => setPageSize(Number(v) || 20)}
                      options={[
                        { value: '20', label: '20 / 页' },
                        { value: '50', label: '50 / 页' },
                        { value: '100', label: '100 / 页' },
                      ]}
                      className="w-24"
                    />
                    <IconButton
                      aria-label="上一页"
                      variant="outline"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <AppIcon icon={ArrowLeft01Icon} />
                    </IconButton>
                    <span className="min-w-12 text-center font-mono text-[11px] tabular">
                      {safePage} / {totalPages}
                    </span>
                    <IconButton
                      aria-label="下一页"
                      variant="outline"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      <AppIcon icon={ArrowRight01Icon} />
                    </IconButton>
                  </div>
                </div>
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* ══════════════════ AREA 2: TRANSLATION ENGINES ══════════════════ */}
      {subView === 'engines' && (
        <div key="engines" className="anim-rise">
          <Section
            icon={<AppIcon icon={CpuIcon} />}
            title="已配置翻译引擎"
            subtitle="支持 OpenAI 兼容大模型、DeepL / DeepLX、Google（含免密通道）与 Azure，密钥 AES-256-GCM 加密存储"
            action={
              <QuietButton aria-label="刷新引擎" onClick={() => void onRefreshAll()}>
                <AppIcon icon={RefreshIcon} />
                <span>刷新</span>
              </QuietButton>
            }
          >
            {translators.length === 0 ? (
              <EmptyState
                icon={<AppIcon icon={CpuIcon} />}
                title="暂无翻译引擎"
                hint="添加大模型 API、DeepL、Google 或 Azure 翻译引擎后即可为任意 RSS 启用翻译。"
                action={
                  <>
                    <GlassButton
                      aria-label="一键启用 Google 免密"
                      size="sm"
                      material="tinted"
                      className={GLASS.accent}
                      onClick={quickAddGoogle}
                    >
                      一键启用 Google 免密
                    </GlassButton>
                    <QuietButton onClick={openAddEngine}>手动添加引擎</QuietButton>
                  </>
                }
              />
            ) : (
              <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {translators.map((tr) => {
                  const busy = busyEngineId === tr.id
                  return (
                    <article
                      key={tr.id}
                      className={`lift surface-inset flex min-w-0 flex-col rounded-[14px] p-4 ${
                        tr.is_default ? '!border-border-strong' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <ProviderBadge provider={tr.provider} active={tr.is_default} />
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-foreground">{tr.name}</span>
                            {tr.is_default && (
                              <Pill tone="ok" dot>
                                默认
                              </Pill>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">{PROVIDER_LABELS[tr.provider]}</div>
                        </div>
                      </div>

                      <KeyValueList className="mt-3 flex-1">
                        <KeyValue label="模型" value={tr.model || '—'} mono={Boolean(tr.model)} />
                        <KeyValue label="默认语言" value={langLabel(tr.default_target_lang)} />
                        <KeyValue
                          label="接口"
                          value={<span title={tr.base_url || undefined}>{tr.base_url || '官方通道'}</span>}
                          mono={Boolean(tr.base_url)}
                        />
                        <KeyValue
                          label="密钥"
                          value={
                            <Pill tone={tr.has_api_key ? 'neutral' : tr.provider === 'google' ? 'accent' : 'warn'}>
                              {tr.has_api_key
                                ? `密钥 ${tr.api_key_hint || '已存'}`
                                : tr.provider === 'google'
                                  ? '免密通道'
                                  : '未填密钥'}
                            </Pill>
                          }
                        />
                      </KeyValueList>

                      <div className="hairline-t mt-2 flex items-center justify-between gap-2 pt-3">
                        <div className="flex items-center gap-1.5">
                          <QuietButton size="xs" disabled={busy} onClick={() => void runEngineTest(tr.id)}>
                            <AppIcon icon={busy ? RefreshIcon : Plug01Icon} className={busy ? 'spin' : undefined} />
                            测试连通
                          </QuietButton>
                          {!tr.is_default && (
                            <QuietButton size="xs" variant="ghost" disabled={busy} onClick={() => void setDefaultEngine(tr.id)}>
                              <AppIcon icon={StarIcon} />
                              设为默认
                            </QuietButton>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5">
                          <IconButton size="xs" aria-label={`编辑 ${tr.name}`} onClick={() => openEditEngine(tr)}>
                            <AppIcon icon={Edit02Icon} />
                          </IconButton>
                          <IconButton size="xs" variant="danger" aria-label={`删除 ${tr.name}`} onClick={() => setDeleteTarget(tr)}>
                            <AppIcon icon={Delete02Icon} />
                          </IconButton>
                        </div>
                      </div>
                    </article>
                  )
                })}
                <button
                  type="button"
                  onClick={openAddEngine}
                  className="lift flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-border-strong text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <span className="flex size-9 items-center justify-center rounded-[10px] bg-muted-strong [&_svg]:size-4">
                    <AppIcon icon={PlusSignIcon} />
                  </span>
                  <span className="text-[13px] font-medium">添加引擎</span>
                  <span className="text-[11px] text-faint">大模型 · DeepL · Google · Azure</span>
                </button>
              </div>
            )}
          </Section>
        </div>
      )}

      {/* ══════════════════ DIALOG 1: SINGLE-FEED TRANSLATION INSPECTOR ══════════════════ */}
      <GlassDialog open={Boolean(inspectSource)} onOpenChange={(o) => !o && setInspectSource(null)}>
        <GlassDialogContent className="!w-[min(32rem,calc(100%-2rem))]">
          <GlassDialogTitle className="truncate">翻译配置 · {inspectSource?.name || ''}</GlassDialogTitle>
          <GlassDialogDescription className="truncate font-mono text-xs">
            {inspectSource?.url || inspectSource?.inbound_address || ''}
          </GlassDialogDescription>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto thin-scroll pr-1">
            <div className="surface-inset divide-y divide-border rounded-[14px] px-3.5">
              <SettingToggleRow
                label="启用此订阅翻译"
                hint="开启后新文章会自动翻译"
                control={<Switch size="sm" label="" checked={insEnabled} onChange={setInsEnabled} />}
              />
              <SettingToggleRow
                label="同时翻译正文与摘要"
                hint="关闭则仅翻译标题"
                control={<Switch size="sm" label="" checked={insBody} onChange={setInsBody} />}
              />
            </div>

            <Collapse open={insEnabled}>
              <div className="space-y-3 pb-0.5">
                <FieldRow label="呈现方式">
                  <GlassTabs
                    aria-label="单源呈现方式"
                    size="sm"
                    value={insMode}
                    onValueChange={setInsMode}
                    options={[
                      { value: 'bilingual', label: '双语对照' },
                      { value: 'translated_only', label: '仅译文' },
                    ]}
                  />
                </FieldRow>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FieldRow label="目标语言">
                    <SelectField value={insLang} onValueChange={setInsLang} options={LANG_OPTIONS} className="w-full" />
                  </FieldRow>
                  <FieldRow label="翻译引擎">
                    <SelectField value={insEngine} onValueChange={setInsEngine} options={engineOptions} className="w-full" />
                  </FieldRow>
                </div>
              </div>
            </Collapse>

            {inspectSource && (
              <div className="hairline-t space-y-3 pt-3">
                <CopyField label="翻译后的 RSS 地址" value={`${base}/feeds/${inspectSource.slug}.xml`} copyLabel="已复制 RSS" />
                <div className="flex flex-wrap items-center gap-2">
                  <QuietButton
                    disabled={!insEnabled || translatingIds.has(inspectSource.id)}
                    onClick={() => void triggerSourceTranslate(inspectSource)}
                  >
                    <AppIcon icon={TranslateIcon} /> 立即翻译
                  </QuietButton>
                  <QuietButton
                    onClick={() => {
                      const target = inspectSource
                      setInspectSource(null)
                      onOpenReader(target)
                    }}
                  >
                    <AppIcon icon={BookOpen01Icon} /> 在线阅读
                  </QuietButton>
                </div>
              </div>
            )}
          </div>

          <GlassDialogFooter>
            <GlassDialogClose>取消</GlassDialogClose>
            <GlassDialogClose variant="solid" action={saveInspector}>
              保存配置
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* ══════════════════ DIALOG 2: ADD / EDIT TRANSLATION ENGINE ══════════════════ */}
      <GlassDialog open={engineModalOpen} onOpenChange={setEngineModalOpen}>
        <GlassDialogContent className="!w-[min(36rem,calc(100%-2rem))]">
          <GlassDialogTitle>{editId ? '编辑翻译引擎' : '添加翻译引擎'}</GlassDialogTitle>
          <GlassDialogDescription>密钥加密存储，保存前可先测试连通性。</GlassDialogDescription>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto thin-scroll pr-1">
            {/* Provider */}
            <div className="space-y-2">
              <SectionLabel>服务类型</SectionLabel>
              <div className="max-w-full overflow-x-auto no-scrollbar py-0.5">
                <GlassTabs
                  aria-label="翻译服务类型"
                  size="sm"
                  value={provider}
                  onValueChange={setProvider}
                  options={[
                    { value: 'llm', label: '大模型' },
                    { value: 'deepl', label: 'DeepL' },
                    { value: 'google', label: 'Google' },
                    { value: 'azure', label: 'Azure' },
                  ]}
                />
              </div>
              <Collapse open={provider === 'llm'}>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] text-faint">预设</span>
                  {LLM_PRESETS.map((p) => (
                    <Chip
                      key={p.id}
                      active={baseUrl === p.base_url && model === p.model}
                      onClick={() => {
                        if (!name.trim()) setName(p.label)
                        setBaseUrl(p.base_url)
                        setModel(p.model)
                      }}
                    >
                      {p.label}
                    </Chip>
                  ))}
                </div>
              </Collapse>
            </div>

            {/* Basics */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldRow label="引擎名称">
                <TextInput
                  value={name}
                  onValueChange={setName}
                  placeholder={provider === 'google' ? 'Google 免密翻译' : '如 DeepSeek 翻译'}
                />
              </FieldRow>
              <FieldRow label="默认目标语言">
                <SelectField value={defaultLang} onValueChange={setDefaultLang} options={LANG_OPTIONS} className="w-full" />
              </FieldRow>
            </div>

            {/* Connection */}
            <div className="space-y-3">
              <FieldRow
                label="接口地址 (Base URL)"
                hint={provider === 'google' ? '可选' : provider === 'deepl' ? '可选 / DeepLX' : undefined}
              >
                <TextInput
                  value={baseUrl}
                  onValueChange={setBaseUrl}
                  placeholder={
                    provider === 'llm'
                      ? 'https://api.deepseek.com/v1'
                      : provider === 'deepl'
                        ? '留空自动识别 Free / Pro'
                        : provider === 'azure'
                          ? 'https://api.cognitive.microsofttranslator.com'
                          : '留空使用官方通道'
                  }
                />
              </FieldRow>

              <Collapse open={provider === 'llm'}>
                <FieldRow label="模型名称">
                  <TextInput value={model} onValueChange={setModel} placeholder="如 deepseek-chat / gpt-4o-mini" />
                </FieldRow>
              </Collapse>

              <Collapse open={provider === 'azure'}>
                <FieldRow label="区域 (Region)">
                  <TextInput value={region} onValueChange={setRegion} placeholder="如 eastasia / global" />
                </FieldRow>
              </Collapse>

              <FieldRow
                label="API Key"
                hint={editId ? '留空保留原密钥' : provider === 'google' ? '留空启用免密通道' : undefined}
              >
                <TextInput
                  type="password"
                  value={apiKey}
                  onValueChange={setApiKey}
                  placeholder={provider === 'google' ? '选填：留空走免费免密翻译' : '输入 API Key'}
                />
              </FieldRow>
            </div>

            <Collapse open={provider === 'llm'}>
              <Disclosure title="自定义系统提示词" hint="可选">
                <textarea
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  rows={3}
                  className="plain-textarea text-xs"
                  placeholder="留空使用内置专业新闻科技译文模板"
                />
              </Disclosure>
            </Collapse>

            <div className="surface-inset flex items-center justify-between gap-3 rounded-[14px] px-3.5 py-2.5">
              <Switch size="sm" label="设为默认引擎" checked={isDefault} onChange={setIsDefault} />
              <QuietButton disabled={testing} onClick={() => void runEngineTest()}>
                <AppIcon icon={testing ? RefreshIcon : Plug01Icon} className={testing ? 'spin' : undefined} />
                {testing ? '测试中…' : '测试连通'}
              </QuietButton>
            </div>

            {testResult && (
              <InlineAlert
                tone={testResult.ok ? 'ok' : 'err'}
                title={testResult.ok ? `连通正常 · ${testResult.latency_ms || 0} ms` : undefined}
              >
                {testResult.ok
                  ? testResult.sample_out
                    ? `译文：${testResult.sample_out}`
                    : undefined
                  : testResult.error || '连接失败'}
              </InlineAlert>
            )}
          </div>

          <GlassDialogFooter>
            <GlassDialogClose>取消</GlassDialogClose>
            <GlassDialogClose variant="solid" action={saveEngine}>
              加密保存
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`删除「${deleteTarget?.name || ''}」？`}
        description="已绑定此引擎的订阅将回退使用默认翻译引擎。"
        confirmLabel="删除"
        onConfirm={deleteEngine}
      />
    </div>
  )
}

/* ─────────────────────────────── Local helpers ─────────────────────────────── */

const ROW_GRID =
  'grid grid-cols-[22px_52px_minmax(0,1fr)_76px] items-center gap-3 md:grid-cols-[22px_52px_minmax(0,1.1fr)_minmax(0,1fr)_76px]'

type GroupKey = 'all' | 'web' | 'imported' | 'social' | 'special'

const GROUPS: { value: GroupKey; label: string }[] = [
  { value: 'all', label: '全部来源' },
  { value: 'web', label: '网页建源' },
  { value: 'imported', label: '导入 RSS' },
  { value: 'social', label: '平台订阅' },
  { value: 'special', label: '邮件 / 推送' },
]

/** Same classification as the list filter (used for the counts in the filter chips). */
function matchesGroup(s: Source, g: GroupKey) {
  if (g === 'all') return true
  const isImp = (s.tags || []).includes('imported-rss')
  const isSoc = OPTIMIZED_RE.test(s.url || '')
  const isSpec = s.type === 'newsletter' || s.type === 'push'
  if (g === 'imported') return isImp
  if (g === 'social') return isSoc
  if (g === 'special') return isSpec
  return !(isImp || isSoc || isSpec)
}

const PROVIDER_INITIALS: Record<Translator['provider'], string> = {
  llm: 'AI',
  deepl: 'D',
  google: 'G',
  azure: 'Az',
}

function ProviderBadge({
  provider,
  active = false,
  small = false,
}: {
  provider: Translator['provider']
  active?: boolean
  small?: boolean
}) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center font-semibold tracking-[-0.02em] ${
        small ? 'size-7 rounded-full text-[10px] ring-2 ring-[var(--panel-strong)]' : 'size-10 rounded-[12px] text-[13px]'
      } ${active ? 'bg-foreground text-background' : 'bg-muted-strong text-foreground'}`}
    >
      {PROVIDER_INITIALS[provider]}
    </span>
  )
}
