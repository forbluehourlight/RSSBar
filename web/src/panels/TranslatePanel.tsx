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
  Copy01Icon,
  Delete02Icon,
  Edit02Icon,
  PlusSignIcon,
  RefreshIcon,
  Search01Icon,
  Settings02Icon,
  TranslateIcon,
} from '@/components/Icons'
import { ConfirmDialog } from '@/components/GlobalModals'
import {
  EmptyState,
  FieldRow,
  GLASS,
  Panel,
  PanelHeader,
  Pill,
  QuietButton,
  SelectField,
  SettingToggleRow,
  TextInput,
} from '@/components/ui'
import { api, copyText, LANG_OPTIONS, langLabel, LLM_PRESETS, SCOPE_OPTIONS } from '@/lib/api'
import { hostOf } from '@/lib/sanitize'
import type { Source, Translator, TranslatorTestResult } from '@/lib/types'

const OPTIMIZED_RE = /(x\.com|twitter\.com|wechat:\/\/|mp\.weixin\.qq\.com|xiaohongshu\.com|zhihu\.com|bsky\.app)/i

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

  return (
    <div className="space-y-4">
      {/* Unified Top Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <GlassTabs
            aria-label="翻译功能分区"
            size="md"
            value={subView}
            onValueChange={setSubView}
            options={[
              { value: 'rules', label: `订阅规则 ${enabledCount}/${sources.length}` },
              { value: 'engines', label: `翻译引擎 ${translators.length}` },
            ]}
          />
          {defaultEngine && (
            <span className="hidden text-xs text-muted-foreground sm:inline">
              默认引擎：<strong className="font-medium text-foreground">{defaultEngine.name}</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {subView === 'rules' ? (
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
          )}
        </div>
      </div>

      {/* Zero-Engine Nudge Banner */}
      {translators.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/8 px-4 py-3 text-xs">
          <span className="text-amber-900 dark:text-amber-200">
            尚未配置翻译引擎。可一键启用免费 Google 免密通道，或接入 DeepSeek / DeepL / Azure。
          </span>
          <div className="flex items-center gap-2">
            <QuietButton variant="solid" size="xs" onClick={quickAddGoogle}>
              一键启用 Google 免密
            </QuietButton>
            <QuietButton size="xs" onClick={openAddEngine}>
              添加 API 引擎
            </QuietButton>
          </div>
        </div>
      )}

      {/* ══════════════════ SUB-VIEW 1: SCALABLE FEED RULES TABLE ══════════════════ */}
      {subView === 'rules' && (
        <Panel className="space-y-3 p-0 overflow-hidden">
          {/* Toolbar */}
          <div className="flex flex-col gap-2.5 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <TextInput
                size="sm"
                value={srcQuery}
                onValueChange={setSrcQuery}
                start={<AppIcon icon={Search01Icon} />}
                placeholder="搜索订阅名称、域名或标签…"
                wrapperClassName="w-full sm:w-64"
              />
              <SelectField
                size="sm"
                aria-label="来源分类"
                value={groupFilter}
                onValueChange={(v) => setGroupFilter(v as typeof groupFilter)}
                options={[
                  { value: 'all', label: '全部来源' },
                  { value: 'web', label: '网页建源' },
                  { value: 'imported', label: '导入 RSS' },
                  { value: 'social', label: '平台订阅' },
                  { value: 'special', label: '邮件 / 推送' },
                ]}
                className="w-28"
              />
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
            </div>

            <div className="flex items-center justify-between gap-2 lg:justify-end">
              <GlassTabs
                aria-label="翻译状态筛选"
                size="sm"
                value={statusFilter}
                onValueChange={setStatusFilter}
                options={[
                  { value: 'all', label: '全部' },
                  { value: 'enabled', label: '已启用' },
                  { value: 'disabled', label: '未启用' },
                ]}
              />
              <QuietButton aria-label="刷新列表" size="sm" onClick={() => void onRefreshAll()}>
                <AppIcon icon={RefreshIcon} />
              </QuietButton>
            </div>
          </div>

          {/* Batch Operation Bar (shown cleanly when >=1 source is selected) */}
          {selectedIds.size > 0 && (
            <div className="flex flex-col gap-3 border-b border-border bg-muted/55 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-foreground">已选 {selectedIds.size} 项</span>
                {filteredSources.length > selectedIds.size && (
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set(filteredSources.map((s) => s.id)))}
                    className="text-ring hover:underline"
                  >
                    全选筛选全部 {filteredSources.length} 项
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="text-muted-foreground hover:text-foreground"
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
                  className="min-w-36 max-w-48"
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
                  className={GLASS.primary}
                  disabled={Boolean(batchBusy)}
                  onClick={() => void applyBatchConfig(true)}
                >
                  {batchBusy || '批量应用'}
                </GlassButton>
                <QuietButton
                  size="sm"
                  disabled={Boolean(batchBusy)}
                  onClick={() => void applyBatchConfig(false)}
                >
                  批量关闭
                </QuietButton>
                <QuietButton
                  size="sm"
                  disabled={Boolean(batchBusy)}
                  onClick={() => void runBatchTranslateNow()}
                >
                  立即翻译
                </QuietButton>
              </div>
            </div>
          )}

          {/* Dense Scannable Table */}
          {filteredSources.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title={sources.length === 0 ? '暂无订阅源' : '无匹配订阅'}
                hint={sources.length === 0 ? '先在「总览」添加或导入 RSS 订阅，再在此按需配置翻译。' : '调整搜索词或筛选条件。'}
              />
            </div>
          ) : (
            <div>
              {/* Table Column Header */}
              <div className="grid grid-cols-[28px_46px_minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-background/60 px-4 py-2 text-[11px] font-medium text-muted-foreground md:grid-cols-[28px_46px_minmax(0,1.2fr)_minmax(0,1fr)_auto]">
                <div className="flex items-center">
                  <Checkbox
                    size="sm"
                    label=""
                    checked={allPageSelected}
                    onChange={(next) => {
                      setSelectedIds((prev) => {
                        const copy = new Set(prev)
                        for (const s of pageItems) {
                          if (next) copy.add(s.id)
                          else copy.delete(s.id)
                        }
                        return copy
                      })
                    }}
                  />
                </div>
                <span>启用</span>
                <span>订阅源</span>
                <span className="hidden md:block">当前策略</span>
                <span className="text-right">操作</span>
              </div>

              {/* Rows */}
              <div className="divide-y divide-border">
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
                      className={`grid grid-cols-[28px_46px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/35 md:grid-cols-[28px_46px_minmax(0,1.2fr)_minmax(0,1fr)_auto] ${
                        checked ? 'bg-muted/45' : ''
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
                        <div className="flex items-center gap-2 truncate text-[11px] text-faint">
                          <span className="truncate font-mono">{domain}</span>
                          {enabled && (
                            <span className="shrink-0 text-muted-foreground md:hidden">
                              · {modeTxt} · {langLabel(tr?.target_lang)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="hidden min-w-0 items-center gap-1.5 md:flex">
                        {enabled ? (
                          <>
                            <Pill tone="accent">{modeTxt}</Pill>
                            <span className="truncate text-xs text-muted-foreground">
                              {langLabel(tr?.target_lang)} · {engName} · {scopeTxt}
                            </span>
                          </>
                        ) : (
                          <span className="text-xs text-faint">未启用</span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-1">
                        {enabled && (
                          <span className="hidden sm:inline-flex">
                            <QuietButton
                              variant="ghost"
                              size="xs"
                              aria-label={`立即翻译 ${s.name}`}
                              title="立即翻译"
                              disabled={isTranslating}
                              onClick={() => void triggerSourceTranslate(s)}
                            >
                              <AppIcon icon={TranslateIcon} />
                              <span>{isTranslating ? '翻译中' : '翻译'}</span>
                            </QuietButton>
                          </span>
                        )}
                        <QuietButton
                          variant="outline"
                          size="xs"
                          aria-label={`配置 ${s.name}`}
                          onClick={() => openInspector(s)}
                        >
                          <AppIcon icon={Settings02Icon} />
                          <span>配置</span>
                        </QuietButton>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Pagination Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-background/50 px-4 py-2.5 text-xs text-muted-foreground">
                <span>
                  第 {pageStart + 1}–{Math.min(pageStart + pageSize, filteredSources.length)} 项，共{' '}
                  {filteredSources.length} 项
                  {selectedIds.size === 0 && (
                    <span className="ml-2 hidden text-faint sm:inline">· 勾选多条可批量应用策略</span>
                  )}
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
            </div>
          )}
        </Panel>
      )}

      {/* ══════════════════ SUB-VIEW 2: TRANSLATION ENGINES DIRECTORY ══════════════════ */}
      {subView === 'engines' && (
        <Panel className="space-y-4">
          <PanelHeader
            title="已配置翻译引擎"
            subtitle="支持 OpenAI 兼容大模型、DeepL / DeepLX、Google（含免密通道）与 Azure，密钥 AES-256-GCM 加密存储"
            action={
              <QuietButton aria-label="刷新引擎" size="sm" onClick={() => void onRefreshAll()}>
                <AppIcon icon={RefreshIcon} />
                <span>刷新</span>
              </QuietButton>
            }
          />

          {translators.length === 0 ? (
            <EmptyState
              title="暂无翻译引擎"
              hint="添加大模型 API、DeepL、Google 或 Azure 翻译引擎后即可为任意 RSS 启用翻译。"
              action={
                <>
                  <GlassButton
                    aria-label="一键启用 Google 免密"
                    size="sm"
                    material="tinted"
                    className={GLASS.primary}
                    onClick={quickAddGoogle}
                  >
                    一键启用 Google 免密
                  </GlassButton>
                  <QuietButton size="sm" onClick={openAddEngine}>
                    手动添加引擎
                  </QuietButton>
                </>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {translators.map((tr) => (
                <div
                  key={tr.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-background/60 p-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-foreground">{tr.name}</span>
                        <Pill>{PROVIDER_LABELS[tr.provider]}</Pill>
                        {tr.is_default && <Pill tone="ok">默认</Pill>}
                      </div>
                      <Pill tone={tr.has_api_key ? 'neutral' : tr.provider === 'google' ? 'accent' : 'warn'}>
                        {tr.has_api_key
                          ? `密钥 ${tr.api_key_hint || '已存'}`
                          : tr.provider === 'google'
                            ? '免密通道'
                            : '未填密钥'}
                      </Pill>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {tr.model ? `${tr.model} · ` : ''}
                      默认 {langLabel(tr.default_target_lang)}
                      {tr.base_url ? ` · ${tr.base_url}` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                    <div className="flex items-center gap-1.5">
                      <QuietButton
                        size="xs"
                        disabled={busyEngineId === tr.id}
                        onClick={() => void runEngineTest(tr.id)}
                      >
                        测试连通
                      </QuietButton>
                      {!tr.is_default && (
                        <QuietButton
                          size="xs"
                          disabled={busyEngineId === tr.id}
                          onClick={() => void setDefaultEngine(tr.id)}
                        >
                          设为默认
                        </QuietButton>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <QuietButton variant="ghost" size="xs" onClick={() => openEditEngine(tr)}>
                        <AppIcon icon={Edit02Icon} /> 编辑
                      </QuietButton>
                      <QuietButton variant="danger" size="xs" onClick={() => setDeleteTarget(tr)}>
                        <AppIcon icon={Delete02Icon} /> 删除
                      </QuietButton>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* ══════════════════ DIALOG 1: SINGLE-FEED TRANSLATION INSPECTOR ══════════════════ */}
      <GlassDialog open={Boolean(inspectSource)} onOpenChange={(o) => !o && setInspectSource(null)}>
        <GlassDialogContent className="!w-[min(32rem,calc(100%-2rem))]">
          <GlassDialogTitle className="truncate">
            翻译配置 · {inspectSource?.name || ''}
          </GlassDialogTitle>
          <GlassDialogDescription className="truncate font-mono text-xs">
            {inspectSource?.url || inspectSource?.inbound_address || ''}
          </GlassDialogDescription>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto thin-scroll pr-1">
            <div className="divide-y divide-border rounded-xl border border-border bg-surface/80 px-3.5 py-1">
              <SettingToggleRow
                label="启用此订阅翻译"
                control={<Switch size="sm" label="" checked={insEnabled} onChange={setInsEnabled} />}
              />
              <SettingToggleRow
                label="同时翻译正文与摘要"
                control={<Switch size="sm" label="" checked={insBody} onChange={setInsBody} />}
              />
            </div>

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
                <SelectField
                  value={insLang}
                  onValueChange={setInsLang}
                  options={LANG_OPTIONS}
                  className="w-full"
                />
              </FieldRow>
              <FieldRow label="翻译引擎">
                <SelectField
                  value={insEngine}
                  onValueChange={setInsEngine}
                  options={engineOptions}
                  className="w-full"
                />
              </FieldRow>
            </div>

            {inspectSource && (
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <QuietButton
                  size="sm"
                  disabled={!insEnabled || translatingIds.has(inspectSource.id)}
                  onClick={() => void triggerSourceTranslate(inspectSource)}
                >
                  <AppIcon icon={TranslateIcon} /> 立即翻译
                </QuietButton>
                <QuietButton
                  size="sm"
                  onClick={() => {
                    const target = inspectSource
                    setInspectSource(null)
                    onOpenReader(target)
                  }}
                >
                  <AppIcon icon={BookOpen01Icon} /> 在线阅读
                </QuietButton>
                <QuietButton
                  size="sm"
                  onClick={() => copyText(`${base}/feeds/${inspectSource.slug}.xml`, '已复制 RSS')}
                >
                  <AppIcon icon={Copy01Icon} /> 复制 RSS
                </QuietButton>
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

          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto thin-scroll pr-1">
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

            {provider === 'llm' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-faint">预设</span>
                {LLM_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      if (!name.trim()) setName(p.label)
                      setBaseUrl(p.base_url)
                      setModel(p.model)
                    }}
                    className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs text-muted-foreground hover:border-border-strong hover:text-foreground"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldRow label="引擎名称">
                <TextInput
                  value={name}
                  onValueChange={setName}
                  placeholder={provider === 'google' ? 'Google 免密翻译' : '如 DeepSeek 翻译'}
                />
              </FieldRow>
              <FieldRow label="默认目标语言">
                <SelectField
                  value={defaultLang}
                  onValueChange={setDefaultLang}
                  options={LANG_OPTIONS}
                  className="w-full"
                />
              </FieldRow>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

              {provider === 'llm' && (
                <FieldRow label="模型名称">
                  <TextInput
                    value={model}
                    onValueChange={setModel}
                    placeholder="如 deepseek-chat / gpt-4o-mini"
                  />
                </FieldRow>
              )}

              {provider === 'azure' && (
                <FieldRow label="区域 (Region)">
                  <TextInput
                    value={region}
                    onValueChange={setRegion}
                    placeholder="如 eastasia / global"
                  />
                </FieldRow>
              )}
            </div>

            <FieldRow
              label="API Key"
              hint={
                editId
                  ? '留空保留原密钥'
                  : provider === 'google'
                    ? '留空启用免密通道'
                    : undefined
              }
            >
              <TextInput
                type="password"
                value={apiKey}
                onValueChange={setApiKey}
                placeholder={provider === 'google' ? '选填：留空走免费免密翻译' : '输入 API Key'}
              />
            </FieldRow>

            {provider === 'llm' && (
              <details className="rounded-xl border border-border bg-surface/80 px-3 py-2">
                <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground">
                  自定义系统提示词（可选）
                </summary>
                <textarea
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  rows={3}
                  className="plain-textarea mt-2 text-xs"
                  placeholder="留空使用内置专业新闻科技译文模板"
                />
              </details>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <Switch size="sm" label="设为默认引擎" checked={isDefault} onChange={setIsDefault} />
              <QuietButton size="sm" disabled={testing} onClick={() => void runEngineTest()}>
                {testing ? '测试中…' : '测试连通'}
              </QuietButton>
            </div>

            {testResult && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  testResult.ok
                    ? 'border-emerald-500/25 bg-emerald-500/8 text-emerald-800 dark:text-emerald-300'
                    : 'border-rose-500/25 bg-rose-500/8 text-rose-700 dark:text-rose-300'
                }`}
              >
                {testResult.ok ? (
                  <div className="space-y-0.5">
                    <div className="font-medium">连通正常 · {testResult.latency_ms || 0} ms</div>
                    {testResult.sample_out && <div>译文：{testResult.sample_out}</div>}
                  </div>
                ) : (
                  <div>{testResult.error || '连接失败'}</div>
                )}
              </div>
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
