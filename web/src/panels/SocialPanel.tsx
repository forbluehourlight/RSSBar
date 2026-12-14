import { useCallback, useEffect, useRef, useState } from 'react'
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassTabs,
} from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Key01Icon,
  RefreshIcon,
} from '@/components/Icons'
import { SocialRecoveryDialog } from '@/components/GlobalModals'
import { GLASS, Panel, PanelHeader, Pill, PreviewCard, StatusDot } from '@/components/ui'
import { api, copyText, STORAGE_KEYS } from '@/lib/api'
import type { DiscoverResponse, SocialPlatformStatus, SocialStatusResponse, WeChatAccount } from '@/lib/types'

const DEFAULT_PLATFORMS: SocialPlatformStatus[] = [
  { id: 'x', name: 'X (Twitter)', has_credential: false, auth_expired_count: 0, source_count: 0 },
  { id: 'wechat_mp', name: '微信公众号', has_credential: false, auth_expired_count: 0, source_count: 0 },
  { id: 'xiaohongshu', name: '小红书', has_credential: false, auth_expired_count: 0, source_count: 0 },
  { id: 'zhihu', name: '知乎', has_credential: false, auth_expired_count: 0, source_count: 0 },
  { id: 'bluesky', name: 'Bluesky', has_credential: true, auth_expired_count: 0, source_count: 0 },
]

const PLAT_BADGE: Record<string, string> = {
  x: '𝕏',
  wechat_mp: '微',
  xiaohongshu: '红',
  zhihu: '知',
  bluesky: 'B',
}

interface SocialPanelProps {
  status: SocialStatusResponse | null
  onRefreshStatus: () => Promise<void>
  onJumpVault: (domain: string) => void
  onDataChanged: () => Promise<void>
}

export function SocialPanel({ status, onRefreshStatus, onJumpVault, onDataChanged }: SocialPanelProps) {
  const [activePlat, setActivePlat] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.socialPlatform) || 'x'
    } catch {
      return 'x'
    }
  })

  // X state
  const [xMode, setXMode] = useState<'profile' | 'list' | 'search' | 'status'>('profile')
  const [xInput, setXInput] = useState('')
  const [xNoRt, setXNoRt] = useState(true)
  const [xReplies, setXReplies] = useState(false)
  const [xMedia, setXMedia] = useState(false)
  const [xBusy, setXBusy] = useState(false)
  const [xPreview, setXPreview] = useState<DiscoverResponse | null>(null)
  const [xPreviewUrl, setXPreviewUrl] = useState('')

  // WeChat state
  const [wxQuery, setWxQuery] = useState('')
  const [wxSearching, setWxSearching] = useState(false)
  const [wxAccounts, setWxAccounts] = useState<WeChatAccount[]>([])
  const [wxSubBusy, setWxSubBusy] = useState<string | null>(null)

  // Xiaohongshu / Zhihu / Bluesky
  const [xhsInput, setXhsInput] = useState('')
  const [zhihuInput, setZhihuInput] = useState('')
  const [bskyInput, setBskyInput] = useState('')
  const [otherBusy, setOtherBusy] = useState(false)

  // Recovery dialog
  const [recovery, setRecovery] = useState<{
    open: boolean
    title: string
    error: string
    vaultDomain: string
    url: string
    name: string
    fullText: boolean
    recipeYaml: string
  }>({
    open: false,
    title: '',
    error: '',
    vaultDomain: '',
    url: '',
    name: '',
    fullText: false,
    recipeYaml: '',
  })

  const railRef = useRef<HTMLDivElement | null>(null)
  const [scrollRatio, setScrollRatio] = useState(0)

  const platforms = status?.platforms && status.platforms.length > 0 ? status.platforms : DEFAULT_PLATFORMS
  const activeIdx = Math.max(
    0,
    platforms.findIndex((p) => p.id === activePlat),
  )

  const selectPlat = useCallback((id: string) => {
    setActivePlat(id)
    try {
      localStorage.setItem(STORAGE_KEYS.socialPlatform, id)
    } catch {}
  }, [])

  useEffect(() => {
    const el = railRef.current
    if (!el) return
    const onScroll = () => {
      const max = el.scrollWidth - el.clientWidth
      setScrollRatio(max > 0 ? el.scrollLeft / max : 0)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const scrollRailBy = (dir: number) => {
    const nextIdx = Math.min(platforms.length - 1, Math.max(0, activeIdx + dir))
    selectPlat(platforms[nextIdx].id)
    railRef.current?.scrollBy({ left: dir * 200, behavior: 'smooth' })
  }

  // Build X URL respecting mode + filters + pasted full URL auto-detection
  const buildXUrl = (rawVal?: string): string => {
    const raw = (rawVal ?? xInput).trim()
    if (!raw) return ''
    if (/^https?:\/\/(x\.com|twitter\.com)\//i.test(raw)) {
      const u = new URL(raw)
      if (xNoRt && !u.searchParams.has('exclude_retweets')) u.searchParams.set('exclude_retweets', '1')
      if (xMedia && !u.pathname.endsWith('/media') && !u.searchParams.has('media_only')) {
        u.searchParams.set('media_only', '1')
      }
      return u.toString()
    }
    if (xMode === 'list') {
      const id = raw.replace(/\D/g, '')
      if (!id) return ''
      const params = new URLSearchParams()
      if (xNoRt) params.set('exclude_retweets', '1')
      if (xMedia) params.set('media_only', '1')
      const qs = params.toString()
      return `https://x.com/i/lists/${id}${qs ? `?${qs}` : ''}`
    }
    if (xMode === 'search') {
      return `https://x.com/search?q=${encodeURIComponent(raw)}`
    }
    if (xMode === 'status') {
      return raw.startsWith('http') ? raw : `https://x.com/i/status/${raw.replace(/\D/g, '')}`
    }
    const handle = raw.replace(/^@/, '').replace(/\/.*$/, '')
    let suffix = ''
    if (xMedia) suffix = '/media'
    else if (xReplies) suffix = '/with_replies'
    const qs = xNoRt ? '?exclude_retweets=1' : ''
    return `https://x.com/${handle}${suffix}${qs}`
  }

  const runSocialSubscribe = async ({
    url,
    fallbackName,
    vaultDomain,
    fullText = false,
    preferFallbackName = false,
    previewOnly = false,
  }: {
    url: string
    fallbackName: string
    vaultDomain: string
    fullText?: boolean
    preferFallbackName?: boolean
    previewOnly?: boolean
  }) => {
    const d = await api<DiscoverResponse>('/api/v1/discover', {
      method: 'POST',
      body: JSON.stringify({ url, full_text: fullText, proxy_media: true }),
    })

    if (previewOnly) {
      setXPreview(d)
      setXPreviewUrl(url)
      if (d.error && !(d.preview_items && d.preview_items.length)) {
        toast.error(d.error)
      } else {
        toast.success(`预览完成 · ${(d.preview_items || []).length} 条`)
      }
      return
    }

    if (d.error && !(d.preview_items && d.preview_items.length)) {
      setRecovery({
        open: true,
        title: '抓取需要配置凭据',
        error: d.error,
        vaultDomain,
        url: d.resolved_url || url,
        name: preferFallbackName ? fallbackName : d.name || fallbackName,
        fullText,
        recipeYaml: d.recipe_yaml || '',
      })
      return
    }

    const res = await api<{ feed_urls?: { rss?: string } }>('/api/v1/sources', {
      method: 'POST',
      body: JSON.stringify({
        name: preferFallbackName ? fallbackName : d.name || fallbackName,
        description: d.description || '',
        url: d.resolved_url || url,
        site_url: d.site_url || d.resolved_url || url,
        current_level: d.level_used || 'L1',
        recipe_yaml: d.recipe_yaml || '',
        full_text: fullText,
        proxy_media: true,
        initial_items: d.preview_items || [],
      }),
    })
    if (res.feed_urls?.rss) await copyText(res.feed_urls.rss, '订阅成功，已复制 RSS')
    else toast.success('订阅成功')
    await onDataChanged()
  }

  const handleXAction = async (previewOnly: boolean, sampleVal?: string, sampleMode?: typeof xMode) => {
    if (sampleMode) setXMode(sampleMode)
    if (sampleVal !== undefined) setXInput(sampleVal)
    const target = sampleVal !== undefined ? sampleVal : xInput
    const mode = sampleMode || xMode
    let url = ''
    if (sampleMode === 'list') {
      url = `https://x.com/i/lists/${target.replace(/\D/g, '')}${xNoRt ? '?exclude_retweets=1' : ''}`
    } else if (sampleMode === 'profile') {
      url = `https://x.com/${target.replace(/^@/, '')}${xNoRt ? '?exclude_retweets=1' : ''}`
    } else {
      url = buildXUrl(target)
    }
    if (!url) {
      toast.warning(mode === 'list' ? '请输入公开 List 链接或 ID' : '请输入 X 账号或链接')
      return
    }
    setXBusy(true)
    try {
      await runSocialSubscribe({
        url,
        fallbackName: target.trim(),
        vaultDomain: 'x.com',
        previewOnly,
      })
    } catch (err) {
      toast.error((err as Error).message || '请求失败')
    } finally {
      setXBusy(false)
    }
  }

  const saveXPreview = async () => {
    if (!xPreview) return
    setXBusy(true)
    try {
      const res = await api<{ feed_urls?: { rss?: string } }>('/api/v1/sources', {
        method: 'POST',
        body: JSON.stringify({
          name: xPreview.name || xInput.trim() || 'X 订阅',
          description: xPreview.description || '',
          url: xPreview.resolved_url || xPreviewUrl,
          site_url: xPreview.site_url || xPreview.resolved_url || xPreviewUrl,
          current_level: xPreview.level_used || 'L1',
          recipe_yaml: xPreview.recipe_yaml || '',
          full_text: false,
          proxy_media: true,
          initial_items: xPreview.preview_items || [],
        }),
      })
      if (res.feed_urls?.rss) await copyText(res.feed_urls.rss, '订阅成功，已复制 RSS')
      else toast.success('订阅成功')
      await onDataChanged()
    } catch (err) {
      toast.error((err as Error).message || '保存失败')
    } finally {
      setXBusy(false)
    }
  }

  const searchWeChat = async () => {
    if (!wxQuery.trim()) {
      toast.warning('请输入公众号名称')
      return
    }
    setWxSearching(true)
    try {
      const res = await api<{ ok: boolean; error?: string; accounts?: WeChatAccount[] }>(
        '/api/v1/social/wechat/search',
        { method: 'POST', body: JSON.stringify({ query: wxQuery.trim() }) },
      )
      if (!res.ok) {
        toast.error(res.error || '请先在「凭据」中配置微信公众号登录态')
        setWxAccounts([])
        return
      }
      setWxAccounts(res.accounts || [])
      if (!res.accounts?.length) toast.info('未找到匹配公众号')
    } catch (err) {
      toast.error((err as Error).message || '搜索失败')
    } finally {
      setWxSearching(false)
    }
  }

  const subscribeWeChat = async (acc: WeChatAccount) => {
    setWxSubBusy(acc.fakeid)
    try {
      await runSocialSubscribe({
        url: `wechat://${acc.fakeid}`,
        fallbackName: acc.nickname,
        vaultDomain: 'mp.weixin.qq.com',
        fullText: true,
        preferFallbackName: true,
      })
    } catch (err) {
      toast.error((err as Error).message || '订阅失败')
    } finally {
      setWxSubBusy(null)
    }
  }

  const platStatusText = (p: SocialPlatformStatus): { text: string; tone: 'ok' | 'warn' | 'neutral' } => {
    if (p.auth_expired_count > 0) return { text: `需重登 (${p.auth_expired_count})`, tone: 'warn' }
    if (p.id === 'bluesky') return { text: '免登录', tone: 'ok' }
    if (p.id === 'x') return { text: p.has_credential ? '已增强' : '零登录', tone: 'ok' }
    if (p.has_credential) return { text: '已就绪', tone: 'ok' }
    return { text: '未配置', tone: 'neutral' }
  }

  const xc = status?.x_channels

  return (
    <div className="space-y-4">
      {/* Platform Selector Strip */}
      <Panel className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>选择平台</span>
            <span className="font-mono text-faint">
              {activeIdx + 1} / {platforms.length}
            </span>
            {status?.default_proxy_set && <Pill tone="ok">代理已配置</Pill>}
            {status?.alert_webhook_enabled && <Pill tone="neutral">告警已开</Pill>}
          </div>
          <GlassButtonGroup aria-label="平台切换与刷新" size="sm" className={GLASS.group}>
            <GlassButtonGroupItem aria-label="上一个平台" disabled={activeIdx <= 0} onClick={() => scrollRailBy(-1)}>
              <AppIcon icon={ArrowLeft01Icon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              aria-label="下一个平台"
              disabled={activeIdx >= platforms.length - 1}
              onClick={() => scrollRailBy(1)}
            >
              <AppIcon icon={ArrowRight01Icon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem aria-label="刷新平台状态" onClick={() => void onRefreshStatus()}>
              <AppIcon icon={RefreshIcon} />
            </GlassButtonGroupItem>
          </GlassButtonGroup>
        </div>

        {/* Scrollable Rail */}
        <div ref={railRef} className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {platforms.map((p) => {
            const selected = p.id === activePlat
            const st = platStatusText(p)
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPlat(p.id)}
                className={`flex min-w-[152px] shrink-0 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  selected
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border bg-background/70 text-foreground hover:border-border-strong'
                }`}
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                    selected ? 'bg-background/15 text-background' : 'bg-muted text-foreground'
                  }`}
                >
                  {PLAT_BADGE[p.id] || p.name.slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold">{p.name}</div>
                  <div
                    className={`mt-0.5 flex items-center gap-1.5 text-[11px] ${
                      selected ? 'opacity-75' : 'text-muted-foreground'
                    }`}
                  >
                    <StatusDot tone={st.tone} />
                    <span>{st.text}</span>
                    <span>· {p.source_count}</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>

        {/* Subtle progress track */}
        <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-foreground/40 transition-all duration-200"
            style={{
              width: `${Math.max(20, 100 / Math.max(1, platforms.length))}%`,
              marginLeft: `${Math.min(
                100 - Math.max(20, 100 / Math.max(1, platforms.length)),
                (activeIdx / Math.max(1, platforms.length - 1)) *
                  (100 - Math.max(20, 100 / Math.max(1, platforms.length))) || scrollRatio * 60,
              )}%`,
            }}
          />
        </div>
      </Panel>

      {/* Single-Focus Active Platform Workspace */}
      {activePlat === 'x' && (
        <Panel className="space-y-4">
          <PanelHeader
            title="X (Twitter)"
            subtitle="零登录实时流 · 支持主页、公开列表、关键词与单条长文"
            action={
              <GlassButton
                size="sm"
                material="tinted"
                className={GLASS.subtle}
                icon={<AppIcon icon={Key01Icon} />}
                onClick={() => onJumpVault('x.com')}
              >
                配置凭据
              </GlassButton>
            }
          />

          {/* 6-Channel Readiness Strip */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Pill tone={xc?.ssr_relay_ready !== false ? 'ok' : 'neutral'}>零登录主通道</Pill>
            <Pill tone={xc?.syndication_list_ready !== false ? 'ok' : 'neutral'}>公开列表通道</Pill>
            <Pill tone={xc?.byoc_graphql_ready ? 'ok' : 'neutral'}>登录态 GraphQL</Pill>
            <Pill tone={xc?.api_v2_ready ? 'ok' : 'neutral'}>官方 API v2</Pill>
            <Pill tone={xc?.bridge_ready ? 'ok' : 'neutral'}>
              自建镜像{xc?.bridge_count ? ` (${xc.bridge_count})` : ''}
            </Pill>
            <Pill tone={xc?.twitterapi_io_ready ? 'ok' : 'neutral'}>托管网关</Pill>
          </div>

          <div className="max-w-full overflow-x-auto no-scrollbar py-0.5">
            <GlassTabs
              aria-label="X 订阅模式"
              size="md"
              value={xMode}
              onValueChange={setXMode}
              options={[
                { value: 'profile', label: '主页' },
                { value: 'list', label: '公开列表' },
                { value: 'search', label: '关键词' },
                { value: 'status', label: '单条' },
              ]}
            />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleXAction(true)
            }}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <GlassInput
              size="md"
              value={xInput}
              onValueChange={setXInput}
              placeholder={
                xMode === 'list'
                  ? '输入公开 List 链接或纯数字 ID'
                  : xMode === 'search'
                    ? '输入关键词或 #话题'
                    : xMode === 'status'
                      ? '粘贴推文链接或状态 ID'
                      : '输入 @用户名 或主页链接'
              }
              clearLabel="清空"
              className="w-full sm:flex-1"
            />
            <div className="flex items-center gap-2">
              <GlassButton
                type="submit"
                size="md"
                material="tinted"
                className={GLASS.subtle}
                disabled={xBusy}
              >
                {xBusy ? '处理中…' : '预览'}
              </GlassButton>
              <GlassButton
                type="button"
                size="md"
                material="tinted"
                className={GLASS.primary}
                disabled={xBusy}
                onClick={() => void handleXAction(false)}
              >
                一键订阅
              </GlassButton>
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-faint">示例</span>
              {[
                { label: '@op7418', val: '@op7418', mode: 'profile' as const },
                { label: '@OpenAI', val: '@OpenAI', mode: 'profile' as const },
                { label: '@karpathy', val: '@karpathy', mode: 'profile' as const },
                { label: 'AI High Signal 列表', val: '1585430245762441216', mode: 'list' as const },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => void handleXAction(true, s.val, s.mode)}
                  className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground hover:border-border-strong hover:text-foreground"
                >
                  {s.label}
                </button>
              ))}
            </div>

            {(xMode === 'profile' || xMode === 'list') && (
              <div className="flex flex-wrap items-center gap-4">
                <Switch size="sm" label="排除转推" checked={xNoRt} onChange={setXNoRt} />
                {xMode === 'profile' && (
                  <Switch size="sm" label="含回复" checked={xReplies} onChange={setXReplies} />
                )}
                <Switch size="sm" label="仅媒体" checked={xMedia} onChange={setXMedia} />
              </div>
            )}
          </div>

          {xPreview && (
            <div className="space-y-3 rounded-2xl border border-border bg-background/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-foreground">{xPreview.name || xInput}</span>
                  <Pill tone="ok">{(xPreview.preview_items || []).length} 条</Pill>
                </div>
                <GlassButton
                  size="sm"
                  material="tinted"
                  className={GLASS.accent}
                  disabled={xBusy}
                  onClick={saveXPreview}
                >
                  确认订阅并复制
                </GlassButton>
              </div>
              {xPreview.preview_items && xPreview.preview_items.length > 0 && (
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {xPreview.preview_items.slice(0, 6).map((it, idx) => (
                    <PreviewCard key={`${it.canonical_url}-${idx}`} item={it} />
                  ))}
                </div>
              )}
            </div>
          )}

          <details className="rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs text-muted-foreground">
            <summary className="cursor-pointer list-none font-medium text-foreground">
              稳定抓取建议
            </summary>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div>1. 公开 X List 无需登录即可按时间序拉取多名博主动态。</div>
              <div>2. 个人号直连可在「凭据」中填入浏览器 Cookie，内存占用极低。</div>
              <div>3. 高频场景可在「凭据」补充 X API Bearer 或自建镜像池。</div>
            </div>
          </details>
        </Panel>
      )}

      {activePlat === 'wechat_mp' && (
        <Panel className="space-y-4">
          <PanelHeader
            title="微信公众号"
            subtitle="搜索公众号一键订阅，自动中转防盗链图片并保留全文"
            action={
              <GlassButton
                size="sm"
                material="tinted"
                className={GLASS.subtle}
                icon={<AppIcon icon={Key01Icon} />}
                onClick={() => onJumpVault('mp.weixin.qq.com')}
              >
                配置凭据
              </GlassButton>
            }
          />
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void searchWeChat()
            }}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <GlassInput
              size="md"
              value={wxQuery}
              onValueChange={setWxQuery}
              placeholder="输入公众号名称，如 晚点LatePost、机器之心"
              clearLabel="清空"
              className="w-full sm:flex-1"
            />
            <GlassButton
              type="submit"
              size="md"
              material="tinted"
              className={GLASS.primary}
              disabled={wxSearching}
            >
              {wxSearching ? '搜索中…' : '搜索'}
            </GlassButton>
          </form>

          {wxAccounts.length > 0 && (
            <div className="space-y-2">
              {wxAccounts.map((acc) => (
                <div
                  key={acc.fakeid}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">{acc.nickname}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {acc.alias || acc.fakeid}
                      {acc.signature ? ` · ${acc.signature}` : ''}
                    </div>
                  </div>
                  <GlassButton
                    size="sm"
                    material="tinted"
                    className={GLASS.primary}
                    disabled={wxSubBusy === acc.fakeid}
                    onClick={() => void subscribeWeChat(acc)}
                  >
                    {wxSubBusy === acc.fakeid ? '订阅中' : '订阅'}
                  </GlassButton>
                </div>
              ))}
            </div>
          )}

          <details className="rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs text-muted-foreground">
            <summary className="cursor-pointer list-none font-medium text-foreground">
              凭据同步说明
            </summary>
            <p className="mt-2">
              登录 mp.weixin.qq.com 后，使用伴侣扩展一键同步 Cookie 与 Token，或在「凭据」中手动粘贴。
            </p>
          </details>
        </Panel>
      )}

      {activePlat === 'xiaohongshu' && (
        <Panel className="space-y-4">
          <PanelHeader
            title="小红书"
            subtitle="订阅博主主页图文与视频笔记，自动保留跳转令牌"
            action={
              <GlassButton
                size="sm"
                material="tinted"
                className={GLASS.subtle}
                icon={<AppIcon icon={Key01Icon} />}
                onClick={() => onJumpVault('xiaohongshu.com')}
              >
                配置凭据
              </GlassButton>
            }
          />
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const raw = xhsInput.trim()
              if (!raw) return toast.warning('请输入小红书博主链接或 ID')
              const url = /^https?:\/\//i.test(raw) ? raw : `https://www.xiaohongshu.com/user/profile/${raw}`
              setOtherBusy(true)
              try {
                await runSocialSubscribe({ url, fallbackName: raw, vaultDomain: 'xiaohongshu.com' })
              } catch (err) {
                toast.error((err as Error).message || '订阅失败')
              } finally {
                setOtherBusy(false)
              }
            }}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <GlassInput
              size="md"
              value={xhsInput}
              onValueChange={setXhsInput}
              placeholder="粘贴博主主页链接或用户 ID"
              clearLabel="清空"
              className="w-full sm:flex-1"
            />
            <GlassButton
              type="submit"
              size="md"
              material="tinted"
              className={GLASS.primary}
              disabled={otherBusy}
            >
              {otherBusy ? '探测中…' : '探测订阅'}
            </GlassButton>
          </form>
          <details className="rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs text-muted-foreground">
            <summary className="cursor-pointer list-none font-medium text-foreground">
              风控与稳定建议
            </summary>
            <p className="mt-2">
              建议配置浏览器登录态 Cookie，并搭配住宅出口或伴侣扩展本地中继推送以提高稳定性。
            </p>
          </details>
        </Panel>
      )}

      {activePlat === 'zhihu' && (
        <Panel className="space-y-4">
          <PanelHeader
            title="知乎"
            subtitle="支持专栏、答主主页动态与每日热榜"
            action={
              <GlassButton
                size="sm"
                material="tinted"
                className={GLASS.subtle}
                icon={<AppIcon icon={Key01Icon} />}
                onClick={() => onJumpVault('zhihu.com')}
              >
                配置凭据
              </GlassButton>
            }
          />
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const raw = zhihuInput.trim()
              if (!raw) return toast.warning('请输入知乎专栏或主页链接')
              setOtherBusy(true)
              try {
                await runSocialSubscribe({ url: raw, fallbackName: raw, vaultDomain: 'zhihu.com' })
              } catch (err) {
                toast.error((err as Error).message || '订阅失败')
              } finally {
                setOtherBusy(false)
              }
            }}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <GlassInput
              size="md"
              value={zhihuInput}
              onValueChange={setZhihuInput}
              placeholder="粘贴专栏或个人主页链接，如 zhuanlan.zhihu.com/..."
              clearLabel="清空"
              className="w-full sm:flex-1"
            />
            <div className="flex items-center gap-2">
              <GlassButton
                type="submit"
                size="md"
                material="tinted"
                className={GLASS.primary}
                disabled={otherBusy}
              >
                {otherBusy ? '探测中…' : '探测订阅'}
              </GlassButton>
              <GlassButton
                type="button"
                size="md"
                material="tinted"
                className={GLASS.subtle}
                disabled={otherBusy}
                onClick={async () => {
                  setOtherBusy(true)
                  try {
                    await runSocialSubscribe({
                      url: 'https://www.zhihu.com/hot',
                      fallbackName: '知乎热榜',
                      vaultDomain: 'zhihu.com',
                    })
                  } catch (err) {
                    toast.error((err as Error).message || '订阅失败')
                  } finally {
                    setOtherBusy(false)
                  }
                }}
              >
                订阅热榜
              </GlassButton>
            </div>
          </form>
        </Panel>
      )}

      {activePlat === 'bluesky' && (
        <Panel className="space-y-4">
          <PanelHeader
            title="Bluesky"
            subtitle="开放协议免登录直连，实时同步配图与动态"
            action={<Pill tone="ok">免登录直连</Pill>}
          />
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const raw = bskyInput.trim()
              if (!raw) return toast.warning('请输入 Bluesky 账号名')
              const url = /^https?:\/\//i.test(raw)
                ? raw
                : `https://bsky.app/profile/${raw.replace(/^@/, '')}`
              setOtherBusy(true)
              try {
                await runSocialSubscribe({ url, fallbackName: raw, vaultDomain: 'bsky.app' })
              } catch (err) {
                toast.error((err as Error).message || '订阅失败')
              } finally {
                setOtherBusy(false)
              }
            }}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <GlassInput
              size="md"
              value={bskyInput}
              onValueChange={setBskyInput}
              placeholder="输入账号名，如 bsky.app 或 jay.bsky.team"
              clearLabel="清空"
              className="w-full sm:flex-1"
            />
            <GlassButton
              type="submit"
              size="md"
              material="tinted"
              className={GLASS.primary}
              disabled={otherBusy}
            >
              {otherBusy ? '订阅中…' : '一键订阅'}
            </GlassButton>
          </form>
        </Panel>
      )}

      <SocialRecoveryDialog
        open={recovery.open}
        onOpenChange={(o) => setRecovery((r) => ({ ...r, open: o }))}
        title={recovery.title}
        errorText={recovery.error}
        onGoVault={() => {
          setRecovery((r) => ({ ...r, open: false }))
          onJumpVault(recovery.vaultDomain)
        }}
        onForceSave={async () => {
          const res = await api<{ feed_urls?: { rss?: string } }>('/api/v1/sources', {
            method: 'POST',
            body: JSON.stringify({
              name: recovery.name,
              url: recovery.url,
              site_url: recovery.url,
              current_level: 'L1',
              recipe_yaml: recovery.recipeYaml,
              full_text: recovery.fullText,
              proxy_media: true,
            }),
          })
          if (res.feed_urls?.rss) await copyText(res.feed_urls.rss, '已保存订阅源并复制 RSS')
          else toast.success('已保存订阅源')
          await onDataChanged()
        }}
      />
    </div>
  )
}
