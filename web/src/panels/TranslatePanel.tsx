import { useEffect, useMemo, useState } from 'react'
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassTabs,
} from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  BookOpen01Icon,
  Copy01Icon,
  PlusSignIcon,
  RefreshIcon,
  Search01Icon,
  TranslateIcon,
} from '@/components/Icons'
import { ConfirmDialog } from '@/components/GlobalModals'
import { EmptyState, FieldRow, GLASS, Panel, PanelHeader, Pill } from '@/components/ui'
import { api, copyText, LANG_OPTIONS, LLM_PRESETS, SCOPE_OPTIONS } from '@/lib/api'
import type { Source, Translator, TranslatorTestResult } from '@/lib/types'

interface TranslatePanelProps {
  translators: Translator[]
  sources: Source[]
  publicURL: string
  onRefreshAll: () => Promise<void>
  onOpenReader: (src: Source) => void
  onJumpImportWithTranslate: () => void
}

const PROVIDER_LABELS: Record<Translator['provider'], string> = {
  llm: '大模型 API',
  deepl: 'DeepL',
  google: 'Google',
  azure: 'Azure',
}

export function TranslatePanel({
  translators,
  sources,
  publicURL,
  onRefreshAll,
  onOpenReader,
  onJumpImportWithTranslate,
}: TranslatePanelProps) {
  // Engine editor state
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
  const [saving, setSaving] = useState(false)
  const [busyEngineId, setBusyEngineId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Translator | null>(null)

  // Source translation list state
  const [srcQuery, setSrcQuery] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [srcFilter, setSrcFilter] = useState<'all' | 'enabled' | 'disabled'>('all')
  const [translatingIds, setTranslatingIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(srcQuery.trim().toLowerCase()), 120)
    return () => window.clearTimeout(t)
  }, [srcQuery])

  const resetForm = () => {
    setEditId('')
    setProvider('llm')
    setName('')
    setDefaultLang('zh-CN')
    setBaseUrl('')
    setModel('')
    setApiKey('')
    setRegion('')
    setSystemPrompt('')
    setIsDefault(false)
    setTestResult(null)
  }

  const startEdit = (tr: Translator) => {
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
  }

  const runTest = async (engineId?: string) => {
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
      if (res.ok) toast.success(`测试通过 (${res.latency_ms || 0}ms)：${res.sample_out || ''}`)
      else toast.error(res.error || '测试失败')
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
      return
    }
    setSaving(true)
    try {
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
      toast.success(editId ? '已更新翻译引擎' : '已加密保存翻译引擎')
      resetForm()
      await onRefreshAll()
    } catch (err) {
      toast.error((err as Error).message || '保存失败')
    } finally {
      setSaving(false)
    }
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
      toast.success('已添加 Google 免密翻译')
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
    if (editId === deleteTarget.id) resetForm()
    setDeleteTarget(null)
    await onRefreshAll()
  }

  const updateSourceTr = async (
    s: Source,
    patch: Partial<{
      enabled: boolean
      translator_id: string
      target_lang: string
      mode: 'bilingual' | 'translated_only'
      translate_body: boolean
    }>,
  ) => {
    const cur = s.translation || {
      enabled: false,
      translator_id: '',
      target_lang: 'zh-CN',
      mode: 'bilingual' as const,
      translate_body: true,
    }
    try {
      await api(`/api/v1/sources/${s.id}/translation`, {
        method: 'PUT',
        body: JSON.stringify({
          enabled: patch.enabled ?? cur.enabled,
          translator_id: patch.translator_id ?? cur.translator_id,
          target_lang: patch.target_lang ?? cur.target_lang,
          mode: patch.mode ?? cur.mode,
          translate_body: patch.translate_body ?? cur.translate_body,
        }),
      })
      await onRefreshAll()
    } catch (err) {
      toast.error((err as Error).message || '保存翻译配置失败')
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
        toast.success(`已翻译 ${res.translated ?? 0} 篇${res.failed ? `（失败 ${res.failed}）` : ''}`)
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

  const filteredSources = useMemo(() => {
    return sources.filter((s) => {
      const on = Boolean(s.translation?.enabled)
      if (srcFilter === 'enabled' && !on) return false
      if (srcFilter === 'disabled' && on) return false
      if (debouncedQ) {
        const hay = `${s.name} ${s.url || ''} ${s.slug}`.toLowerCase()
        if (!hay.includes(debouncedQ)) return false
      }
      return true
    })
  }, [sources, srcFilter, debouncedQ])

  const engineOptions = [
    { value: '', label: '默认引擎' },
    ...translators.map((t) => ({ value: t.id, label: `${t.name} (${t.provider})` })),
  ]
  const base = (publicURL || location.origin).replace(/\/$/, '')

  return (
    <div className="space-y-4">
      {/* Top Split: Engine Form + Saved Engines */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Add / Edit Engine */}
        <Panel className="space-y-4 lg:col-span-7">
          <PanelHeader
            title={editId ? '编辑翻译引擎' : '添加翻译引擎'}
            subtitle="密钥使用 AES-256-GCM 加密存储"
            action={
              editId ? (
                <GlassButton size="sm" material="tinted" className={GLASS.subtle} onClick={resetForm}>
                  取消编辑
                </GlassButton>
              ) : undefined
            }
          />

          <div className="max-w-full overflow-x-auto no-scrollbar py-0.5">
            <GlassTabs
              aria-label="翻译服务类型"
              size="md"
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
              <span className="text-xs text-faint">预设</span>
              {LLM_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    if (!name.trim()) setName(p.label)
                    setBaseUrl(p.base_url)
                    setModel(p.model)
                  }}
                  className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground hover:border-border-strong hover:text-foreground"
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">引擎名称</label>
              <GlassInput
                size="lg"
                value={name}
                onValueChange={setName}
                placeholder={provider === 'google' ? 'Google 免密翻译' : '如 DeepSeek 翻译'}
                className="w-full"
              />
            </div>
            <GlassSelect
              label="默认目标语言"
              value={defaultLang}
              onValueChange={(v) => v && setDefaultLang(v)}
              options={[...LANG_OPTIONS]}
              className="w-full"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FieldRow
              label="接口地址 (Base URL)"
              hint={provider === 'google' ? '可选' : provider === 'deepl' ? '可选 / DeepLX' : undefined}
            >
              <GlassInput
                size="md"
                value={baseUrl}
                onValueChange={setBaseUrl}
                placeholder={
                  provider === 'llm'
                    ? 'https://api.deepseek.com/v1'
                    : provider === 'deepl'
                      ? '留空自动识别 Free / Pro'
                      : provider === 'azure'
                        ? 'https://api.cognitive.microsofttranslator.com'
                        : '留空使用官方地址'
                }
                className="w-full"
              />
            </FieldRow>

            {provider === 'llm' && (
              <FieldRow label="模型名称">
                <GlassInput
                  size="md"
                  value={model}
                  onValueChange={setModel}
                  placeholder="如 deepseek-chat / gpt-4o-mini"
                  className="w-full"
                />
              </FieldRow>
            )}

            {provider === 'azure' && (
              <FieldRow label="区域 (Region)">
                <GlassInput
                  size="md"
                  value={region}
                  onValueChange={setRegion}
                  placeholder="如 eastasia / global"
                  className="w-full"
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
                  ? '留空自动走免密通道'
                  : undefined
            }
          >
            <GlassInput
              type="password"
              size="md"
              value={apiKey}
              onValueChange={setApiKey}
              placeholder={provider === 'google' ? '选填：留空启用免费免密翻译' : '输入 API Key'}
              className="w-full"
            />
          </FieldRow>

          {provider === 'llm' && (
            <details className="rounded-xl border border-border bg-background/60 px-3.5 py-2.5">
              <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground">
                自定义系统提示词（可选）
              </summary>
              <textarea
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                rows={3}
                className="plain-textarea mt-2.5 text-xs"
                placeholder="默认已针对新闻与科技文章优化译文准确度与术语保留"
              />
            </details>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Switch size="sm" label="设为默认引擎" checked={isDefault} onChange={setIsDefault} />
            <div className="flex items-center gap-2">
              <GlassButton
                size="md"
                material="tinted"
                className={GLASS.subtle}
                disabled={testing}
                onClick={() => void runTest()}
              >
                {testing ? '测试中…' : '测试连通'}
              </GlassButton>
              <GlassButton
                size="md"
                material="tinted"
                className={GLASS.primary}
                disabled={saving}
                onClick={saveEngine}
              >
                {saving ? '保存中…' : '加密保存'}
              </GlassButton>
            </div>
          </div>

          {testResult && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                testResult.ok
                  ? 'border-emerald-500/25 bg-emerald-500/8 text-emerald-800 dark:text-emerald-300'
                  : 'border-rose-500/25 bg-rose-500/8 text-rose-700 dark:text-rose-300'
              }`}
            >
              {testResult.ok ? (
                <div className="space-y-1">
                  <div className="font-medium">连通正常 · {testResult.latency_ms || 0} ms</div>
                  {testResult.sample_in && <div className="opacity-75">原文：{testResult.sample_in}</div>}
                  {testResult.sample_out && <div>译文：{testResult.sample_out}</div>}
                </div>
              ) : (
                <div>{testResult.error || '连接失败'}</div>
              )}
            </div>
          )}
        </Panel>

        {/* Right: Saved Engines */}
        <Panel className="space-y-4 lg:col-span-5">
          <PanelHeader
            title={`已配置引擎 (${translators.length})`}
            action={
              <GlassButton
                size="sm"
                material="tinted"
                className={GLASS.subtle}
                aria-label="刷新翻译引擎"
                icon={<AppIcon icon={RefreshIcon} />}
                onClick={() => void onRefreshAll()}
              />
            }
          />

          {translators.length === 0 ? (
            <EmptyState
              title="暂无翻译引擎"
              hint="可先添加 Google 免密通道，或填入 DeepSeek / DeepL / Azure 密钥。"
              action={
                <GlassButton size="md" material="tinted" className={GLASS.primary} onClick={quickAddGoogle}>
                  一键启用 Google 免密
                </GlassButton>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {translators.map((tr) => (
                <div
                  key={tr.id}
                  className="space-y-2.5 rounded-xl border border-border bg-background/60 p-3.5"
                >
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

                  <div className="truncate text-[11px] text-muted-foreground">
                    {tr.model ? `${tr.model} · ` : ''}
                    默认 {tr.default_target_lang || 'zh-CN'}
                    {tr.base_url ? ` · ${tr.base_url}` : ''}
                  </div>

                  <GlassButtonGroup aria-label={`${tr.name} 操作`} size="sm" className={GLASS.group}>
                    <GlassButtonGroupItem
                      disabled={busyEngineId === tr.id}
                      onClick={() => void runTest(tr.id)}
                    >
                      测试
                    </GlassButtonGroupItem>
                    {!tr.is_default && (
                      <>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem
                          disabled={busyEngineId === tr.id}
                          onClick={() => void setDefaultEngine(tr.id)}
                        >
                          设为默认
                        </GlassButtonGroupItem>
                      </>
                    )}
                    <GlassButtonGroupSeparator />
                    <GlassButtonGroupItem onClick={() => startEdit(tr)}>编辑</GlassButtonGroupItem>
                    <GlassButtonGroupSeparator />
                    <GlassButtonGroupItem onClick={() => setDeleteTarget(tr)}>删除</GlassButtonGroupItem>
                  </GlassButtonGroup>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* Bottom: Per-Source Translation Matrix */}
      <Panel className="space-y-4">
        <PanelHeader
          title="按订阅启用翻译"
          subtitle="各项开关修改后立即生效，新文章自动翻译"
          action={
            <GlassButtonGroup aria-label="翻译源操作" size="md" className={GLASS.group}>
              <GlassButtonGroupItem onClick={onJumpImportWithTranslate}>
                <AppIcon icon={PlusSignIcon} />
                <span>导入外部 RSS</span>
              </GlassButtonGroupItem>
              <GlassButtonGroupSeparator />
              <GlassButtonGroupItem aria-label="刷新" onClick={() => void onRefreshAll()}>
                <AppIcon icon={RefreshIcon} />
              </GlassButtonGroupItem>
            </GlassButtonGroup>
          }
        />

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <GlassInput
            size="md"
            value={srcQuery}
            onValueChange={setSrcQuery}
            start={<AppIcon icon={Search01Icon} />}
            placeholder="筛选订阅名称"
            clearLabel="清空"
            className="w-full sm:max-w-xs"
          />
          <GlassTabs
            aria-label="翻译启用筛选"
            size="sm"
            value={srcFilter}
            onValueChange={setSrcFilter}
            options={[
              { value: 'all', label: `全部 (${sources.length})` },
              { value: 'enabled', label: '已启用' },
              { value: 'disabled', label: '未启用' },
            ]}
          />
        </div>

        {filteredSources.length === 0 ? (
          <EmptyState title="暂无符合条件的订阅源" />
        ) : (
          <div className="space-y-2.5">
            {filteredSources.map((s) => {
              const tr = s.translation || {
                enabled: false,
                translator_id: '',
                target_lang: 'zh-CN',
                mode: 'bilingual' as const,
                translate_body: true,
              }
              const running = translatingIds.has(s.id)
              const rssUrl = `${base}/feeds/${s.slug}.xml`

              return (
                <div
                  key={s.id}
                  className="space-y-3 rounded-xl border border-border bg-background/60 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Switch
                        size="sm"
                        label=""
                        checked={Boolean(tr.enabled)}
                        onChange={(v) => void updateSourceTr(s, { enabled: v })}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-foreground">{s.name}</div>
                        <div className="truncate font-mono text-[11px] text-faint">
                          {s.url || s.inbound_address}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <GlassTabs
                        aria-label={`${s.name} 呈现模式`}
                        size="sm"
                        value={tr.mode === 'translated_only' ? 'translated_only' : 'bilingual'}
                        onValueChange={(m) => void updateSourceTr(s, { mode: m })}
                        options={[
                          { value: 'bilingual', label: '双语' },
                          { value: 'translated_only', label: '仅译文' },
                        ]}
                      />
                      <GlassButtonGroup aria-label={`${s.name} 翻译操作`} size="sm" className={GLASS.group}>
                        <GlassButtonGroupItem
                          disabled={!tr.enabled || running}
                          onClick={() => void triggerSourceTranslate(s)}
                        >
                          <AppIcon icon={TranslateIcon} />
                          <span>{running ? '翻译中' : '翻译'}</span>
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem aria-label="阅读" onClick={() => onOpenReader(s)}>
                          <AppIcon icon={BookOpen01Icon} />
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem
                          aria-label="复制 RSS"
                          onClick={() => copyText(rssUrl, '已复制 RSS')}
                        >
                          <AppIcon icon={Copy01Icon} />
                        </GlassButtonGroupItem>
                      </GlassButtonGroup>
                    </div>
                  </div>

                  {tr.enabled && (
                    <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-3">
                      <GlassSelect
                        label="目标语言"
                        value={tr.target_lang || 'zh-CN'}
                        onValueChange={(v) => v && void updateSourceTr(s, { target_lang: v })}
                        options={[...LANG_OPTIONS]}
                        className="w-full"
                      />
                      <GlassSelect
                        label="翻译引擎"
                        value={tr.translator_id || ''}
                        onValueChange={(v) => void updateSourceTr(s, { translator_id: v ?? '' })}
                        options={engineOptions}
                        className="w-full"
                      />
                      <GlassSelect
                        label="翻译范围"
                        value={tr.translate_body === false ? '0' : '1'}
                        onValueChange={(v) => v && void updateSourceTr(s, { translate_body: v === '1' })}
                        options={[...SCOPE_OPTIONS]}
                        className="w-full"
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Panel>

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
