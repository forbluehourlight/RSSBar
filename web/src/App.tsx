import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassStyles,
  GlassTabs,
} from '@/components/liquid-glass'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  DashboardSquare01Icon,
  Download01Icon,
  GlobalIcon,
  Key01Icon,
  Layers01Icon,
  LockKeyIcon,
  Moon02Icon,
  RssIcon,
  Search01Icon,
  Sun02Icon,
  TranslateIcon,
  type IconType,
} from '@/components/Icons'
import { AuthDialog, DiagnosticsDialog, ReaderDialog } from '@/components/GlobalModals'
import { VisualStudio } from '@/components/VisualStudio'
import { GLASS, StatusDot } from '@/components/ui'
import { OverviewPanel, type WorkbenchMode } from '@/panels/OverviewPanel'
import { SocialPanel } from '@/panels/SocialPanel'
import { SourcesPanel } from '@/panels/SourcesPanel'
import { TranslatePanel } from '@/panels/TranslatePanel'
import { CollectionsPanel } from '@/panels/CollectionsPanel'
import { VaultPanel } from '@/panels/VaultPanel'
import { SearchPanel } from '@/panels/SearchPanel'
import {
  api,
  downloadOPML,
  formatUptime,
  getToken,
  saveToken,
  setUnauthorizedHandler,
  STORAGE_KEYS,
} from '@/lib/api'
import type {
  CredentialItem,
  FetchLog,
  HealthResponse,
  PresetItem,
  PreviewItem,
  SocialStatusResponse,
  Source,
  StatsResponse,
  TabId,
  Translator,
  VirtualFeed,
} from '@/lib/types'

function resolveInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.theme)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {}
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

const NAV: { id: TabId; label: string; icon: IconType }[] = [
  { id: 'discover', label: '总览', icon: DashboardSquare01Icon },
  { id: 'sources', label: '订阅', icon: RssIcon },
  { id: 'social', label: '平台', icon: GlobalIcon },
  { id: 'translate', label: '翻译', icon: TranslateIcon },
  { id: 'vfeeds', label: '合集', icon: Layers01Icon },
  { id: 'search', label: '检索', icon: Search01Icon },
  { id: 'vault', label: '凭据', icon: LockKeyIcon },
]

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(resolveInitialTheme)
  const [activeTab, setActiveTab] = useState<TabId>('discover')
  const [workbenchMode, setWorkbenchMode] = useState<WorkbenchMode>('discover')
  const [importTrPreEnabled, setImportTrPreEnabled] = useState(false)
  const [vaultPresetDomain, setVaultPresetDomain] = useState('')

  // Data state
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [presets, setPresets] = useState<PresetItem[]>([])
  const [sources, setSources] = useState<Source[]>([])
  const [publicURL, setPublicURL] = useState('')
  const [translators, setTranslators] = useState<Translator[]>([])
  const [socialStatus, setSocialStatus] = useState<SocialStatusResponse | null>(null)
  const [vfeeds, setVfeeds] = useState<VirtualFeed[]>([])
  const [credentials, setCredentials] = useState<CredentialItem[]>([])
  const [logs, setLogs] = useState<FetchLog[]>([])

  // Global dialogs & overlay
  const [diagOpen, setDiagOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const authOpenRef = useRef(false)
  const [readerSource, setReaderSource] = useState<Source | null>(null)
  const [readerSingleItem, setReaderSingleItem] = useState<PreviewItem | null>(null)
  const [visualState, setVisualState] = useState<{ open: boolean; url: string }>({ open: false, url: '' })

  useEffect(() => {
    authOpenRef.current = authOpen
  }, [authOpen])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.style.colorScheme = theme
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme)
    } catch {}
  }, [theme])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (!authOpenRef.current) {
        setAuthOpen(true)
      }
    })
  }, [])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (doc.startViewTransition && !reduce) {
      doc.startViewTransition(() => {
        document.documentElement.setAttribute('data-theme', next)
        document.documentElement.style.colorScheme = next
        setTheme(next)
      })
    } else {
      setTheme(next)
    }
  }

  const loadHealthAndStats = useCallback(async () => {
    try {
      const h = await fetch('/health').then((r) => (r.ok ? r.json() : null))
      if (h) {
        setHealth(h as HealthResponse)
        if ((h as HealthResponse).public_url) setPublicURL((h as HealthResponse).public_url || '')
      }
    } catch {
      setHealth(null)
    }
    try {
      const st = await api<StatsResponse>('/api/v1/stats')
      setStats(st)
    } catch {}
  }, [])

  const loadSources = useCallback(async () => {
    try {
      const res = await api<{ public_url?: string; sources?: Source[] }>('/api/v1/sources')
      if (res.public_url) setPublicURL(res.public_url)
      setSources(res.sources || [])
    } catch {}
  }, [])

  const loadTranslators = useCallback(async () => {
    try {
      const res = await api<{ translators?: Translator[] }>('/api/v1/translators')
      setTranslators(res.translators || [])
    } catch {}
  }, [])

  const loadPresets = useCallback(async () => {
    try {
      const res = await api<{ presets?: PresetItem[] }>('/api/v1/presets')
      setPresets(res.presets || [])
    } catch {}
  }, [])

  const loadSocialStatus = useCallback(async () => {
    try {
      const res = await api<SocialStatusResponse>('/api/v1/social/status')
      setSocialStatus(res)
    } catch {}
  }, [])

  const loadVirtualFeeds = useCallback(async () => {
    try {
      const res = await api<{ virtual_feeds?: VirtualFeed[] }>('/api/v1/vfeeds')
      setVfeeds(res.virtual_feeds || [])
    } catch {}
  }, [])

  const loadCredentials = useCallback(async () => {
    try {
      const res = await api<{ credentials?: CredentialItem[] }>('/api/v1/credentials')
      setCredentials(res.credentials || [])
    } catch {}
  }, [])

  const loadLogs = useCallback(async () => {
    try {
      const res = await api<{ logs?: FetchLog[] }>('/api/v1/logs?limit=50')
      setLogs(res.logs || [])
    } catch {}
  }, [])

  const bootstrap = useCallback(async () => {
    await Promise.all([loadHealthAndStats(), loadPresets(), loadSources(), loadTranslators()])
  }, [loadHealthAndStats, loadPresets, loadSources, loadTranslators])

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  const handleTabChange = useCallback(
    (tab: TabId) => {
      setActiveTab(tab)
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
      if (tab === 'social') void loadSocialStatus()
      else if (tab === 'sources') void loadSources()
      else if (tab === 'translate') void Promise.all([loadTranslators(), loadSources()])
      else if (tab === 'vfeeds') void Promise.all([loadSources(), loadVirtualFeeds()])
      else if (tab === 'vault') void loadCredentials()
      else if (tab === 'search') void loadLogs()
      else if (tab === 'discover') void loadHealthAndStats()
    },
    [loadCredentials, loadHealthAndStats, loadLogs, loadSocialStatus, loadSources, loadTranslators, loadVirtualFeeds],
  )

  // Keyboard: 1–7 jump between sections when not typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (document.querySelector('[role="dialog"]')) return
      const n = Number(e.key)
      if (n >= 1 && n <= NAV.length) handleTabChange(NAV[n - 1].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handleTabChange])

  const refreshCoreData = useCallback(async () => {
    await Promise.all([loadHealthAndStats(), loadSources(), loadTranslators()])
  }, [loadHealthAndStats, loadSources, loadTranslators])

  const handleClearToken = () => {
    saveToken('')
    setSources([])
    setTranslators([])
    setLogs([])
    setVfeeds([])
    setCredentials([])
    setStats(null)
    toast.info('已清除本地密钥')
  }

  const showHTTPS =
    typeof window !== 'undefined' && (window.location.protocol === 'https:' || Boolean(health?.panel_https_only))

  const workerOk = health?.worker?.status === 'ok'
  const engineTone = !health ? 'err' : workerOk ? 'ok' : 'warn'
  const engineLabel = !health ? '控制面离线' : workerOk ? '引擎运行中' : '基础模式'
  const engineSub = !health
    ? '无法连接 /health'
    : `${workerOk ? health.worker?.profile || 'lite' : 'L0 确定性'} · ${(health.go_alloc_mb ?? 0).toFixed(1)} MB · ${formatUptime(health.uptime_seconds)}`

  const translatedCount = sources.filter((s) => s.translation?.enabled).length
  const attentionCount = sources.filter(
    (s) => s.last_status === 'error' || s.last_status === 'auth_expired',
  ).length

  const counts: Partial<Record<TabId, ReactNode>> = {
    sources:
      attentionCount > 0 ? (
        <span className="inline-flex items-center gap-1 text-rose-500">
          <span className="size-1.5 rounded-full bg-current" />
          {attentionCount}
        </span>
      ) : sources.length > 0 ? (
        sources.length
      ) : null,
    translate: translatedCount > 0 ? translatedCount : null,
    vfeeds: stats?.virtual_feeds ? stats.virtual_feeds : null,
  }

  const sideOptions = NAV.map((n, idx) => ({
    value: n.id,
    icon: <AppIcon icon={n.icon} />,
    'aria-label': `${n.label}（快捷键 ${idx + 1}）`,
    label: (
      <span className="flex w-[132px] items-center justify-between gap-2">
        <span>{n.label}</span>
        {counts[n.id] !== null && counts[n.id] !== undefined && (
          <span className="text-[11px] font-medium text-faint tabular">{counts[n.id]}</span>
        )}
      </span>
    ),
  }))

  const dockOptions = NAV.map((n) => ({
    value: n.id,
    icon: <AppIcon icon={n.icon} />,
    'aria-label': n.label,
    label: '',
  }))

  const utilityGroup = (
    <GlassButtonGroup aria-label="全局操作" size="sm" className={`shrink-0 ${GLASS.group}`}>
      <GlassButtonGroupItem
        aria-label="导出 OPML"
        onClick={() => void downloadOPML().catch((e) => toast.error((e as Error).message || '导出失败'))}
      >
        <AppIcon icon={Download01Icon} />
      </GlassButtonGroupItem>
      <GlassButtonGroupSeparator />
      <GlassButtonGroupItem aria-label="管理密钥" onClick={() => setAuthOpen(true)}>
        <AppIcon icon={Key01Icon} />
      </GlassButtonGroupItem>
      <GlassButtonGroupSeparator />
      <GlassButtonGroupItem aria-label={theme === 'dark' ? '切换浅色主题' : '切换深色主题'} onClick={toggleTheme}>
        <AppIcon icon={theme === 'dark' ? Sun02Icon : Moon02Icon} />
      </GlassButtonGroupItem>
    </GlassButtonGroup>
  )

  const brand = (
    <button
      type="button"
      onClick={() => handleTabChange('discover')}
      className="flex min-w-0 items-center gap-2.5 rounded-[12px] text-left outline-none"
    >
      <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-[11px] bg-gradient-to-br from-[#ff9a3c] via-[#ff6a1a] to-[#f43f5e] text-white shadow-[0_6px_16px_-6px_rgba(255,106,26,0.7)]">
        <AppIcon icon={RssIcon} className="size-[18px]" strokeWidth={2.2} />
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] leading-5 font-semibold tracking-[-0.01em]">RSSBar</span>
        <span className="block text-[11px] leading-4 text-faint">Feed Control Plane</span>
      </span>
    </button>
  )

  return (
    <div className="relative min-h-dvh text-foreground">
      <div className="app-backdrop" aria-hidden />
      <GlassStyles />
      <GlassToaster side="bottom" align="end" offset={16} gather={false} />

      <div className="relative z-10 lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
        {/* ── Desktop sidebar ── */}
        <aside className="sticky top-0 hidden h-dvh p-3 pr-0 lg:block">
          <div className="surface flex h-full flex-col rounded-[26px] p-3">
            <div className="px-2 pt-1.5 pb-5">{brand}</div>

            <nav aria-label="主导航" className="min-h-0 flex-1 overflow-y-auto no-scrollbar">
              <div className="px-2 pb-2 text-[11px] font-medium text-faint">工作区</div>
              <GlassTabs
                aria-label="主导航"
                orientation="vertical"
                size="lg"
                value={activeTab}
                onValueChange={handleTabChange}
                options={sideOptions}
                className="w-full"
              />
            </nav>

            <div className="mt-3 space-y-3">
              <button
                type="button"
                onClick={() => setDiagOpen(true)}
                className="lift surface-inset flex w-full items-center gap-3 rounded-[16px] px-3 py-2.5 text-left hover:border-border-strong"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-surface/70">
                  <StatusDot tone={engineTone} pulse={engineTone === 'ok'} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    {engineLabel}
                    {showHTTPS && (
                      <span className="rounded-full bg-emerald-500/12 px-1.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-300">
                        HTTPS
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-[11px] text-faint tabular">{engineSub}</span>
                </span>
              </button>
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] text-faint">v1 · {theme === 'dark' ? '深色' : '浅色'}</span>
                {utilityGroup}
              </div>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          {/* ── Mobile / tablet top bar ── */}
          <header className="sticky top-0 z-30 px-3 pt-3 lg:hidden">
            <div className="surface-strong flex h-14 items-center justify-between gap-3 rounded-[20px] pr-2 pl-3">
              {brand}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDiagOpen(true)}
                  aria-label="查看引擎状态"
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-surface/60 px-2.5 text-[11px] font-medium text-muted-foreground"
                >
                  <StatusDot tone={engineTone} pulse={engineTone === 'ok'} />
                  <span className="hidden sm:inline">{engineLabel}</span>
                </button>
                {utilityGroup}
              </div>
            </div>
          </header>

          <main key={activeTab} className="mx-auto w-full max-w-[1280px] px-3 pt-5 pb-32 sm:px-6 lg:px-8 lg:pt-8 lg:pb-14">
            {activeTab === 'discover' && (
              <OverviewPanel
                health={health}
                stats={stats}
                presets={presets}
                translators={translators}
                publicURL={publicURL}
                workbenchMode={workbenchMode}
                onWorkbenchModeChange={setWorkbenchMode}
                importTrPreEnabled={importTrPreEnabled}
                onClearImportTrPreEnabled={() => setImportTrPreEnabled(false)}
                onOpenVisual={(url) => setVisualState({ open: true, url })}
                onOpenReaderById={(id) => {
                  const found = sources.find((s) => s.id === id)
                  if (found) {
                    setReaderSingleItem(null)
                    setReaderSource(found)
                  } else {
                    void loadSources().then(() => setActiveTab('sources'))
                  }
                }}
                onNavigate={handleTabChange}
                onDataChanged={refreshCoreData}
              />
            )}

            {activeTab === 'social' && (
              <SocialPanel
                status={socialStatus}
                onRefreshStatus={loadSocialStatus}
                onJumpVault={(dom) => {
                  setVaultPresetDomain(dom)
                  handleTabChange('vault')
                }}
                onDataChanged={async () => {
                  await refreshCoreData()
                  await loadSocialStatus()
                }}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesPanel
                sources={sources}
                translators={translators}
                publicURL={publicURL}
                onRefresh={refreshCoreData}
                onOpenReader={(src) => {
                  setReaderSingleItem(null)
                  setReaderSource(src)
                }}
                onJumpImport={() => {
                  setWorkbenchMode('import')
                  handleTabChange('discover')
                }}
              />
            )}

            {activeTab === 'translate' && (
              <TranslatePanel
                translators={translators}
                sources={sources}
                publicURL={publicURL}
                onRefreshAll={refreshCoreData}
                onOpenReader={(src) => {
                  setReaderSingleItem(null)
                  setReaderSource(src)
                }}
                onJumpImportWithTranslate={() => {
                  setImportTrPreEnabled(true)
                  setWorkbenchMode('import')
                  handleTabChange('discover')
                }}
              />
            )}

            {activeTab === 'vfeeds' && (
              <CollectionsPanel
                sources={sources}
                vfeeds={vfeeds}
                publicURL={publicURL}
                onRefresh={async () => {
                  await Promise.all([loadVirtualFeeds(), loadHealthAndStats()])
                }}
              />
            )}

            {activeTab === 'vault' && (
              <VaultPanel
                credentials={credentials}
                presetDomain={vaultPresetDomain}
                onClearPresetDomain={() => setVaultPresetDomain('')}
                onRefresh={async () => {
                  await Promise.all([loadCredentials(), loadSocialStatus(), loadSources()])
                }}
              />
            )}

            {activeTab === 'search' && (
              <SearchPanel
                logs={logs}
                onRefreshLogs={loadLogs}
                onOpenItem={(item) => {
                  setReaderSource(null)
                  setReaderSingleItem(item)
                }}
              />
            )}
          </main>
        </div>
      </div>

      {/* ── Mobile floating dock: content scrolls under real liquid glass ── */}
      <nav
        aria-label="移动主导航"
        className="pointer-events-none fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:hidden"
      >
        <div className="pointer-events-auto">
          <GlassTabs
            aria-label="移动主导航"
            size="lg"
            value={activeTab}
            onValueChange={handleTabChange}
            options={dockOptions}
            className="!bg-white/55 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.35)] backdrop-blur-xl dark:!bg-neutral-900/55"
          />
        </div>
      </nav>

      {/* Global Dialogs & Visual Studio */}
      <DiagnosticsDialog open={diagOpen} onOpenChange={setDiagOpen} health={health} />

      <AuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        initialToken={getToken()}
        onSave={(t) => {
          saveToken(t)
          toast.success('密钥已保存，正在连接…')
          void bootstrap()
        }}
        onClear={handleClearToken}
      />

      <ReaderDialog
        open={Boolean(readerSource || readerSingleItem)}
        onOpenChange={(o) => {
          if (!o) {
            setReaderSource(null)
            setReaderSingleItem(null)
          }
        }}
        source={readerSource}
        singleItem={readerSingleItem}
      />

      <VisualStudio
        open={visualState.open}
        initialUrl={visualState.url}
        onClose={() => setVisualState({ open: false, url: '' })}
        onCreated={() => void refreshCoreData()}
      />
    </div>
  )
}
