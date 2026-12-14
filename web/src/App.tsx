import { useCallback, useEffect, useRef, useState } from 'react'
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
  Download01Icon,
  Key01Icon,
  Moon02Icon,
  RssIcon,
  Sun02Icon,
} from '@/components/Icons'
import { AuthDialog, DiagnosticsDialog, ReaderDialog } from '@/components/GlobalModals'
import { VisualStudio } from '@/components/VisualStudio'
import { GLASS, Pill, StatusDot } from '@/components/ui'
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

  const handleTabChange = (tab: TabId) => {
    setActiveTab(tab)
    if (tab === 'social') void loadSocialStatus()
    else if (tab === 'sources') void loadSources()
    else if (tab === 'translate') void Promise.all([loadTranslators(), loadSources()])
    else if (tab === 'vfeeds') void Promise.all([loadSources(), loadVirtualFeeds()])
    else if (tab === 'vault') void loadCredentials()
    else if (tab === 'search') void loadLogs()
    else if (tab === 'discover') void loadHealthAndStats()
  }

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
    typeof window !== 'undefined' &&
    (window.location.protocol === 'https:' || Boolean(health?.panel_https_only))

  const workerOk = health?.worker?.status === 'ok'
  const engineTone = !health ? 'err' : workerOk ? 'ok' : 'warn'
  const engineLabel = !health
    ? '离线'
    : workerOk
      ? `运行中 · ${health.worker?.profile || 'lite'}`
      : '基础模式'

  const translatedCount = sources.filter((s) => s.translation?.enabled).length

  const navOptions: { value: TabId; label: string }[] = [
    { value: 'discover', label: '总览' },
    { value: 'social', label: '平台' },
    { value: 'sources', label: sources.length > 0 ? `订阅 ${sources.length}` : '订阅' },
    { value: 'translate', label: translatedCount > 0 ? `翻译 ${translatedCount}` : '翻译' },
    { value: 'vfeeds', label: '合集' },
    { value: 'vault', label: '凭据' },
    { value: 'search', label: '检索' },
  ]

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <GlassStyles />
      <GlassToaster side="bottom" align="end" offset={16} />

      {/* Sticky Minimalist Header */}
      <header className="header-ambient sticky top-0 z-30 border-b border-border">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Brand + Compact Status */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleTabChange('discover')}
              className="flex items-center gap-2 text-left outline-none"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-foreground text-background">
                <AppIcon icon={RssIcon} className="size-4" />
              </span>
              <span className="text-[15px] font-semibold tracking-tight">RSSBar</span>
            </button>

            <button
              type="button"
              onClick={() => setDiagOpen(true)}
              title="查看引擎运行状态"
              className="hidden items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground sm:inline-flex"
            >
              <StatusDot tone={engineTone} />
              <span>{engineLabel}</span>
            </button>

            {showHTTPS && (
              <Pill tone="ok" className="hidden md:inline-flex">
                HTTPS
              </Pill>
            )}
          </div>

          {/* Center: Primary Navigation GlassTabs (Desktop) */}
          <nav className="hidden xl:flex" aria-label="主导航">
            <GlassTabs
              aria-label="主导航"
              size="md"
              value={activeTab}
              onValueChange={handleTabChange}
              options={navOptions}
            />
          </nav>

          {/* Right: Unified Utility GlassButtonGroup */}
          <GlassButtonGroup aria-label="全局操作" size="sm" className={`shrink-0 ${GLASS.group}`}>
            <GlassButtonGroupItem
              aria-label="导出 OPML"
              onClick={() =>
                void downloadOPML().catch((e) => toast.error((e as Error).message || '导出失败'))
              }
            >
              <AppIcon icon={Download01Icon} />
              <span className="hidden sm:inline">OPML</span>
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem aria-label="管理密钥" onClick={() => setAuthOpen(true)}>
              <AppIcon icon={Key01Icon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem
              aria-label={theme === 'dark' ? '切换浅色主题' : '切换深色主题'}
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            >
              <AppIcon icon={theme === 'dark' ? Sun02Icon : Moon02Icon} />
            </GlassButtonGroupItem>
          </GlassButtonGroup>
        </div>

        {/* Tablet & Mobile Primary Nav Strip */}
        <div className="border-t border-border/70 px-4 py-2 sm:px-6 xl:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <GlassTabs
              aria-label="移动主导航"
              size="sm"
              value={activeTab}
              onValueChange={handleTabChange}
              options={navOptions}
            />
            <button
              type="button"
              onClick={() => setDiagOpen(true)}
              aria-label="查看引擎状态"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] text-muted-foreground sm:hidden"
            >
              <StatusDot tone={engineTone} />
              <span>状态</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-6xl px-4 py-5 pb-12 sm:px-6">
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
