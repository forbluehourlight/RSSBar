import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  EyeIcon,
  GlobalIcon,
  InformationCircleIcon,
  Key01Icon,
  NewTwitterIcon,
  RefreshIcon,
  RssIcon,
  Search01Icon,
  Shield01Icon,
  UserGroupIcon,
} from '@/components/Icons'
import { SocialRecoveryDialog } from '@/components/GlobalModals'
import {
  Chip,
  Collapse,
  Disclosure,
  EmptyState,
  GLASS,
  IconButton,
  InlineAlert,
  KeyValue,
  KeyValueList,
  PageHeader,
  Panel,
  PanelHeader,
  Pill,
  PreviewCard,
  QuietButton,
  Ring,
  Section,
  SectionLabel,
  Skeleton,
  StatTile,
  StatusDot,
  TextInput,
  type Tone,
} from '@/components/ui'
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

/** Brand-ish tint for each platform's badge. */
const PLAT_TINT: Record<string, string> = {
  x: 'bg-foreground text-background',
  wechat_mp: 'bg-emerald-500 text-white',
  xiaohongshu: 'bg-rose-500 text-white',
  zhihu: 'bg-blue-600 text-white',
  bluesky: 'bg-sky-500 text-white',
}

interface PlatMeta {
  /** Vault domain for the credential call-to-action (none = no credential needed). */
  domain?: string
  tagline: string
  credHint: string
  features: { label: string; hint: string }[]
}

const PLAT_META: Record<string, PlatMeta> = {
  x: {
    domain: 'x.com',
    tagline: '零登录实时流 · 支持主页、公开列表、关键词与单条长文',
    credHint: '零登录即可订阅；配置 Cookie、API Bearer 或自建镜像池可解锁增强通道。',
    features: [],
  },
  wechat_mp: {
    domain: 'mp.weixin.qq.com',
    tagline: '搜索公众号一键订阅，自动中转防盗链图片并保留全文',
    credHint: '搜索与抓取需要 mp.weixin.qq.com 的登录态（Cookie 与 Token）。',
    features: [
      { label: '公众号搜索', hint: '按名称查找' },
      { label: '全文保留', hint: '自动抓取正文' },
      { label: '图片中转', hint: '绕过防盗链' },
    ],
  },
  xiaohongshu: {
    domain: 'xiaohongshu.com',
    tagline: '订阅博主主页图文与视频笔记，自动保留跳转令牌',
    credHint: '建议配置浏览器登录态 Cookie，以提高抓取稳定性。',
    features: [
      { label: '博主主页', hint: '链接或用户 ID' },
      { label: '图文与视频', hint: '笔记同步' },
      { label: '跳转令牌', hint: '自动保留' },
    ],
  },
  zhihu: {
    domain: 'zhihu.com',
    tagline: '支持专栏、答主主页动态与每日热榜',
    credHint: '如遇访问受限，可在凭据库配置知乎登录态 Cookie。',
    features: [
      { label: '专栏', hint: 'zhuanlan.zhihu.com' },
      { label: '答主动态', hint: '个人主页' },
      { label: '每日热榜', hint: '一键订阅' },
    ],
  },
  bluesky: {
    tagline: '开放协议免登录直连，实时同步配图与动态',
    credHint: '开放协议直连，无需任何凭据。',
    features: [
      { label: '个人主页', hint: '账号名或链接' },
      { label: '配图同步', hint: '实时' },
      { label: '免登录', hint: '开放协议' },
    ],
  },
}

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

function PlatBadge({ id, name, size = 'sm' }: { id: string; name: string; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={cx(
        'flex shrink-0 items-center justify-center rounded-full font-bold leading-none',
        size === 'sm' ? 'size-5 text-[10px] [&_svg]:!size-3' : 'size-8 text-[13px] [&_svg]:!size-4',
        PLAT_TINT[id] || 'bg-muted-strong text-foreground',
      )}
    >
      {id === 'x' ? <AppIcon icon={NewTwitterIcon} strokeWidth={2} /> : PLAT_BADGE[id] || name.slice(0, 1)}
    </span>
  )
}

interface ReadyCheck {
  key: string
  label: string
  hint?: string
  ready: boolean
  tone: Tone
  state: string
  group?: string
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
  const [recovery, setRecovery] = useState({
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
  const [railOverflow, setRailOverflow] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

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
      setRailOverflow(max > 1)
    }
    onScroll()
    el.addEventListener('scroll', onScroll, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onScroll) : null
    ro?.observe(el)
    return () => {
      el.removeEventListener('scroll', onScroll)
      ro?.disconnect()
    }
  }, [])

  // Keep the selected platform tab centred in the rail (mobile / narrow widths).
  const firstCentre = useRef(true)
  useEffect(() => {
    const el = railRef.current
    if (!el) return
    const raf = requestAnimationFrame(() => {
      const btn = el.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')
      if (!btn || el.scrollWidth <= el.clientWidth + 1) return
      const er = el.getBoundingClientRect()
      const br = btn.getBoundingClientRect()
      const left = el.scrollLeft + (br.left - er.left) - (el.clientWidth - br.width) / 2
      el.scrollTo({ left, behavior: firstCentre.current ? 'auto' : 'smooth' })
      firstCentre.current = false
    })
    return () => cancelAnimationFrame(raf)
  }, [activePlat, platforms.length])

  const scrollRailBy = (dir: number) => {
    const nextIdx = Math.min(platforms.length - 1, Math.max(0, activeIdx + dir))
    selectPlat(platforms[nextIdx].id)
    railRef.current?.scrollBy({ left: dir * 200, behavior: 'smooth' })
  }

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

  /* ───────────────────────── Derived presentation ───────────────────────── */

  const current: SocialPlatformStatus =
    platforms.find((p) => p.id === activePlat) ||
    DEFAULT_PLATFORMS.find((p) => p.id === activePlat) || {
      id: activePlat,
      name: activePlat,
      has_credential: false,
      auth_expired_count: 0,
      source_count: 0,
    }
  const meta: PlatMeta | undefined = PLAT_META[activePlat]
  const currentStatus = platStatusText(current)

  const totalSources = platforms.reduce((a, p) => a + (p.source_count || 0), 0)
  const totalExpired = platforms.reduce((a, p) => a + (p.auth_expired_count || 0), 0)
  const readyPlatforms = platforms.filter((p) => platStatusText(p).tone === 'ok').length

  const xPrimaryReady = (xc?.zero_login_ready ?? xc?.ssr_relay_ready) !== false
  const xChecks: ReadyCheck[] = [
    {
      key: 'zero',
      group: '免登录通道',
      label: '零登录主通道',
      hint: xc?.ssr_relay_state ? `中继状态 · ${xc.ssr_relay_state}` : '主页 · 关键词 · 单条',
      ready: xPrimaryReady,
      tone: xPrimaryReady ? 'ok' : 'warn',
      state: xPrimaryReady ? '可用' : '不可用',
    },
    {
      key: 'list',
      group: '免登录通道',
      label: '公开列表通道',
      hint: '公开 List 按时间序拉取',
      ready: xc?.syndication_list_ready !== false,
      tone: xc?.syndication_list_ready !== false ? 'ok' : 'warn',
      state: xc?.syndication_list_ready !== false ? '可用' : '不可用',
    },
    {
      key: 'gql',
      group: '增强通道',
      label: '登录态 GraphQL',
      hint: '浏览器 Cookie',
      ready: !!xc?.byoc_graphql_ready,
      tone: xc?.byoc_graphql_ready ? 'ok' : 'neutral',
      state: xc?.byoc_graphql_ready ? '可用' : '未启用',
    },
    {
      key: 'api',
      group: '增强通道',
      label: '官方 API v2',
      hint: 'Bearer Token',
      ready: !!xc?.api_v2_ready,
      tone: xc?.api_v2_ready ? 'ok' : 'neutral',
      state: xc?.api_v2_ready ? '可用' : '未启用',
    },
    {
      key: 'bridge',
      group: '增强通道',
      label: '自建镜像',
      hint: xc?.bridge_count ? `镜像池 · ${xc.bridge_count} 个实例` : '镜像池',
      ready: !!xc?.bridge_ready,
      tone: xc?.bridge_ready ? 'ok' : 'neutral',
      state: xc?.bridge_ready ? `可用${xc?.bridge_count ? ` (${xc.bridge_count})` : ''}` : '未启用',
    },
    {
      key: 'gw',
      group: '增强通道',
      label: '托管网关',
      hint: '第三方托管 API',
      ready: !!xc?.twitterapi_io_ready,
      tone: xc?.twitterapi_io_ready ? 'ok' : 'neutral',
      state: xc?.twitterapi_io_ready ? '可用' : '未启用',
    },
  ]
  const xReadyCount = xChecks.filter((c) => c.ready).length

  const genericChecks = (p: SocialPlatformStatus): ReadyCheck[] => {
    const noCred = p.id === 'bluesky'
    const list: ReadyCheck[] = [
      noCred
        ? { key: 'cred', label: '凭据', hint: '开放协议直连', ready: true, tone: 'ok', state: '无需' }
        : {
            key: 'cred',
            label: '登录态凭据',
            hint: PLAT_META[p.id]?.domain || '凭据库',
            ready: p.has_credential,
            tone: p.has_credential ? 'ok' : 'neutral',
            state: p.has_credential ? '已保存' : '未配置',
          },
    ]
    if (!noCred) {
      list.push({
        key: 'session',
        label: '登录态有效',
        hint: '订阅源抓取未报失效',
        ready: p.auth_expired_count === 0 && p.has_credential,
        tone: p.auth_expired_count > 0 ? 'warn' : p.has_credential ? 'ok' : 'neutral',
        state: p.auth_expired_count > 0 ? `${p.auth_expired_count} 个失效` : p.has_credential ? '有效' : '—',
      })
    }
    list.push(
      {
        key: 'proxy',
        label: '默认出口代理',
        hint: '全局代理设置',
        ready: !!status?.default_proxy_set,
        tone: status?.default_proxy_set ? 'ok' : 'neutral',
        state: status?.default_proxy_set ? '已配置' : '未设置',
      },
      {
        key: 'alert',
        label: '失效告警',
        hint: 'Webhook 通知',
        ready: !!status?.alert_webhook_enabled,
        tone: status?.alert_webhook_enabled ? 'ok' : 'neutral',
        state: status?.alert_webhook_enabled ? '已开启' : '未开启',
      },
      {
        key: 'sources',
        label: '已有订阅源',
        hint: '该平台下的订阅',
        ready: p.source_count > 0,
        tone: p.source_count > 0 ? 'ok' : 'neutral',
        state: p.source_count > 0 ? `${p.source_count} 个` : '暂无',
      },
    )
    return list
  }

  const checks = activePlat === 'x' ? xChecks : genericChecks(current)
  const checksReady = checks.filter((c) => c.ready).length
  const ringTone: Tone =
    activePlat === 'x'
      ? xPrimaryReady
        ? 'ok'
        : 'warn'
      : current.auth_expired_count > 0
        ? 'warn'
        : current.has_credential || current.id === 'bluesky'
          ? 'ok'
          : 'accent'

  const railMask: CSSProperties | undefined = railOverflow
    ? (() => {
        const l = scrollRatio > 0.02 ? 'transparent' : '#000'
        const r = scrollRatio < 0.98 ? 'transparent' : '#000'
        const g = `linear-gradient(to right, ${l} 0, #000 28px, #000 calc(100% - 28px), ${r} 100%)`
        return { maskImage: g, WebkitMaskImage: g }
      })()
    : undefined

  const platOptions = platforms.map((p) => {
    const st = platStatusText(p)
    return {
      value: p.id,
      'aria-label': `${p.name} · ${st.text} · ${p.source_count} 个订阅源`,
      icon: (
        <span className="relative flex">
          <PlatBadge id={p.id} name={p.name} />
          {st.tone !== 'neutral' && (
            <span className="absolute -top-0.5 -right-0.5 flex rounded-full ring-2 ring-[var(--panel-strong)]">
              <StatusDot tone={st.tone} />
            </span>
          )}
        </span>
      ),
      label: (
        <span className="flex items-center gap-1.5">
          <span>{p.name}</span>
          <span className="rounded-full bg-foreground/[0.06] px-1.5 text-[11px] leading-[18px] font-medium text-muted-foreground tabular">
            {p.source_count}
          </span>
        </span>
      ),
    }
  })

  /* ───────────────────────── Shared bits ───────────────────────── */

  const subscribeRow = (input: ReactNode, actions: ReactNode, onSubmit: (e: FormEvent<HTMLFormElement>) => void) => (
    <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="min-w-0 sm:flex-1">{input}</div>
      <div className="flex shrink-0 items-center gap-2 max-sm:[&>*]:flex-1">{actions}</div>
    </form>
  )

  const featureGrid = (features: { label: string; hint: string }[]) =>
    features.length > 0 ? (
      <div className="stagger grid grid-cols-3 gap-2">
        {features.map((f) => (
          <div key={f.label} className="surface-inset min-w-0 rounded-[14px] px-3 py-2.5">
            <div className="truncate text-xs font-medium text-foreground">{f.label}</div>
            <div className="mt-0.5 truncate text-[11px] text-faint">{f.hint}</div>
          </div>
        ))}
      </div>
    ) : null

  const creationHeader = {
    title: current.name,
    subtitle: meta?.tagline,
    icon: <PlatBadge id={current.id} name={current.name} size="md" />,
  }

  /* ───────────────────────── Render ───────────────────────── */

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<AppIcon icon={GlobalIcon} />}
        title="平台"
        description="社交与内容平台的一站式订阅：查看通道就绪度、管理登录态并直接创建订阅源。"
        meta={
          <>
            {status?.default_proxy_set && (
              <Pill tone="ok" dot>
                代理已配置
              </Pill>
            )}
            {status?.alert_webhook_enabled && <Pill tone="neutral">告警已开</Pill>}
          </>
        }
        actions={
          <>
            <div className="flex items-center gap-1">
              <IconButton
                size="sm"
                variant="outline"
                aria-label="上一个平台"
                disabled={activeIdx <= 0}
                onClick={() => scrollRailBy(-1)}
              >
                <AppIcon icon={ArrowLeft01Icon} />
              </IconButton>
              <span className="w-10 text-center font-mono text-[11px] text-faint tabular">
                {activeIdx + 1}/{platforms.length}
              </span>
              <IconButton
                size="sm"
                variant="outline"
                aria-label="下一个平台"
                disabled={activeIdx >= platforms.length - 1}
                onClick={() => scrollRailBy(1)}
              >
                <AppIcon icon={ArrowRight01Icon} />
              </IconButton>
            </div>
            <QuietButton
              size="sm"
              aria-label="刷新平台状态"
              disabled={refreshing}
              onClick={() => {
                setRefreshing(true)
                void onRefreshStatus().finally(() => setRefreshing(false))
              }}
            >
              <AppIcon icon={RefreshIcon} className={refreshing ? 'spin' : ''} />
              刷新状态
            </QuietButton>
          </>
        }
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile i={0} label="平台订阅源" icon={<AppIcon icon={RssIcon} />} value={totalSources} hint={`分布在 ${platforms.length} 个平台`} />
        <StatTile
          i={1}
          label="已就绪平台"
          icon={<AppIcon icon={Shield01Icon} />}
          value={readyPlatforms}
          unit={`/ ${platforms.length}`}
          hint="可直接订阅的平台"
          visual={
            <Ring value={(readyPlatforms / Math.max(1, platforms.length)) * 100} size={40} stroke={5} tone="ok" />
          }
        />
        <StatTile
          i={2}
          label="需重新登录"
          icon={<AppIcon icon={Key01Icon} />}
          tone={totalExpired > 0 ? 'warn' : undefined}
          value={totalExpired}
          unit="个源"
          hint={totalExpired > 0 ? '前往凭据库更新登录态' : '所有登录态正常'}
        />
        <StatTile
          i={3}
          label="X 可用通道"
          icon={<AppIcon icon={NewTwitterIcon} />}
          value={xReadyCount}
          unit={`/ ${xChecks.length}`}
          hint={xPrimaryReady ? '零登录主通道在线' : '主通道暂不可用'}
          visual={<Ring value={(xReadyCount / xChecks.length) * 100} size={40} stroke={5} tone={xPrimaryReady ? 'ok' : 'warn'} />}
        />
      </div>

      {/* Platform switcher */}
      <div ref={railRef} className="anim-rise max-w-full overflow-x-auto no-scrollbar py-0.5" style={{ ...railMask, ['--i' as string]: 4 } as CSSProperties}>
        <GlassTabs aria-label="选择平台" size="lg" value={activePlat} onValueChange={selectPlat} options={platOptions} />
      </div>

      {/* Active platform workspace */}
      <div key={activePlat} className="anim-rise grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* ── Main column: creation + previews ── */}
        <div className="min-w-0 space-y-5">
          {activePlat === 'x' && (
            <>
              <Section {...creationHeader} i={0} bodyClassName="space-y-4">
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

                {subscribeRow(
                  <TextInput
                    size="lg"
                    value={xInput}
                    onValueChange={setXInput}
                    start={<AppIcon icon={xMode === 'search' ? Search01Icon : NewTwitterIcon} />}
                    placeholder={
                      xMode === 'list'
                        ? '输入公开 List 链接或纯数字 ID'
                        : xMode === 'search'
                          ? '输入关键词或 #话题'
                          : xMode === 'status'
                            ? '粘贴推文链接或状态 ID'
                            : '输入 @用户名 或主页链接'
                    }
                    wrapperClassName="w-full"
                  />,
                  <>
                    <QuietButton type="submit" size="md" className="!h-10" disabled={xBusy}>
                      <AppIcon icon={EyeIcon} />
                      {xBusy ? '处理中…' : '预览'}
                    </QuietButton>
                    <GlassButton
                      aria-label="一键订阅"
                      type="button"
                      size="md"
                      material="tinted"
                      className={GLASS.primary}
                      disabled={xBusy}
                      onClick={() => void handleXAction(false)}
                    >
                      一键订阅
                    </GlassButton>
                  </>,
                  (e) => {
                    e.preventDefault()
                    void handleXAction(true)
                  },
                )}

                <Collapse open={xMode === 'profile' || xMode === 'list'}>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5">
                    <Switch size="sm" label="排除转推" checked={xNoRt} onChange={setXNoRt} />
                    {xMode === 'profile' && <Switch size="sm" label="含回复" checked={xReplies} onChange={setXReplies} />}
                    <Switch size="sm" label="仅媒体" checked={xMedia} onChange={setXMedia} />
                  </div>
                </Collapse>

                <div className="flex flex-wrap items-center gap-2">
                  <SectionLabel className="mr-1">快速预览</SectionLabel>
                  {[
                    { label: '@op7418', val: '@op7418', mode: 'profile' as const },
                    { label: '@OpenAI', val: '@OpenAI', mode: 'profile' as const },
                    { label: '@karpathy', val: '@karpathy', mode: 'profile' as const },
                    { label: 'AI High Signal 列表', val: '1585430245762441216', mode: 'list' as const },
                  ].map((s) => (
                    <Chip key={s.label} disabled={xBusy} onClick={() => void handleXAction(true, s.val, s.mode)}>
                      {s.label}
                    </Chip>
                  ))}
                </div>

                <Disclosure title="稳定抓取建议" icon={<AppIcon icon={InformationCircleIcon} />}>
                  <ol className="grid grid-cols-1 gap-2 text-xs leading-relaxed text-muted-foreground sm:grid-cols-3">
                    <li>1. 公开 X List 无需登录即可按时间序拉取多名博主动态。</li>
                    <li>2. 个人号直连可在「凭据」中填入浏览器 Cookie，内存占用极低。</li>
                    <li>3. 高频场景可在「凭据」补充 X API Bearer 或自建镜像池。</li>
                  </ol>
                </Disclosure>
              </Section>

              {xPreview ? (
                <Section
                  i={1}
                  icon={<AppIcon icon={EyeIcon} />}
                  title={
                    <span className="flex items-center gap-2">
                      <span className="truncate">{xPreview.name || xInput}</span>
                      <Pill tone="ok">{(xPreview.preview_items || []).length} 条</Pill>
                    </span>
                  }
                  subtitle={<span className="font-mono">{xPreview.resolved_url || xPreviewUrl}</span>}
                  action={
                    <GlassButton
                      aria-label="确认订阅并复制"
                      size="sm"
                      material="tinted"
                      className={GLASS.accent}
                      disabled={xBusy}
                      onClick={saveXPreview}
                    >
                      确认订阅并复制
                    </GlassButton>
                  }
                >
                  {xPreview.preview_items && xPreview.preview_items.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {xPreview.preview_items.slice(0, 6).map((it, idx) => (
                        <PreviewCard key={`${it.canonical_url}-${idx}`} item={it} i={idx} />
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={<AppIcon icon={EyeIcon} />}
                      title="预览没有返回内容"
                      hint={xPreview.error || '可尝试切换模式，或在凭据库启用增强通道后再试。'}
                    />
                  )}
                </Section>
              ) : (
                <Panel i={1} padding="sm">
                  {xBusy ? (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {[0, 1, 2, 3].map((k) => (
                        <div key={k} className="flex gap-3 rounded-[14px] border border-border p-3">
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-3.5 w-4/5" />
                            <Skeleton className="h-3 w-full" />
                            <Skeleton className="h-3 w-2/5" />
                          </div>
                          <Skeleton className="size-[68px] shrink-0" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={<AppIcon icon={EyeIcon} />}
                      title="预览时间线"
                      hint="输入账号、列表或关键词后点「预览」，最近的动态会出现在这里，确认后再订阅。"
                      className="py-10"
                    />
                  )}
                </Panel>
              )}
            </>
          )}

          {activePlat === 'wechat_mp' && (
            <>
              <Section {...creationHeader} i={0} bodyClassName="space-y-4">
                {subscribeRow(
                  <TextInput
                    size="lg"
                    value={wxQuery}
                    onValueChange={setWxQuery}
                    start={<AppIcon icon={Search01Icon} />}
                    placeholder="输入公众号名称，如 晚点LatePost、机器之心"
                    wrapperClassName="w-full"
                  />,
                  <GlassButton
                    aria-label="搜索公众号"
                    type="submit"
                    size="md"
                    material="tinted"
                    className={GLASS.primary}
                    disabled={wxSearching}
                  >
                    {wxSearching ? '搜索中…' : '搜索'}
                  </GlassButton>,
                  (e) => {
                    e.preventDefault()
                    void searchWeChat()
                  },
                )}
                {featureGrid(meta?.features || [])}
                <Disclosure title="凭据同步说明" icon={<AppIcon icon={InformationCircleIcon} />}>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    登录 mp.weixin.qq.com 后，使用伴侣扩展一键同步 Cookie 与 Token，或在「凭据」中手动粘贴。
                  </p>
                </Disclosure>
              </Section>

              <Section
                i={1}
                flush
                icon={<AppIcon icon={UserGroupIcon} />}
                title="搜索结果"
                subtitle={wxAccounts.length > 0 ? `${wxAccounts.length} 个公众号` : '搜索后在此一键订阅'}
              >
                {wxSearching ? (
                  <div className="divide-y divide-border">
                    {[0, 1, 2].map((k) => (
                      <div key={k} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                        <Skeleton className="size-9 shrink-0 rounded-full" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-3.5 w-1/3" />
                          <Skeleton className="h-3 w-2/3" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : wxAccounts.length > 0 ? (
                  <ul className="stagger divide-y divide-border">
                    {wxAccounts.map((acc) => (
                      <li
                        key={acc.fakeid}
                        className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-muted sm:px-5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-[13px] font-semibold text-emerald-700 dark:text-emerald-300">
                            {acc.nickname.slice(0, 1)}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-medium text-foreground">{acc.nickname}</div>
                            <div className="truncate text-xs text-muted-foreground">
                              {acc.alias || acc.fakeid}
                              {acc.signature ? ` · ${acc.signature}` : ''}
                            </div>
                          </div>
                        </div>
                        <QuietButton
                          variant="solid"
                          size="sm"
                          disabled={wxSubBusy === acc.fakeid}
                          onClick={() => void subscribeWeChat(acc)}
                        >
                          {wxSubBusy === acc.fakeid ? '订阅中' : '订阅'}
                        </QuietButton>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="p-4 sm:p-5">
                    <EmptyState
                      icon={<AppIcon icon={Search01Icon} />}
                      title="还没有搜索结果"
                      hint="输入公众号名称搜索，匹配的账号会列在这里，点「订阅」即可创建全文订阅源。"
                      className="py-10"
                    />
                  </div>
                )}
              </Section>
            </>
          )}

          {activePlat === 'xiaohongshu' && (
            <Section {...creationHeader} i={0} bodyClassName="space-y-4">
              {subscribeRow(
                <TextInput
                  size="lg"
                  value={xhsInput}
                  onValueChange={setXhsInput}
                  placeholder="粘贴博主主页链接或用户 ID"
                  wrapperClassName="w-full"
                />,
                <GlassButton
                  aria-label="探测订阅"
                  type="submit"
                  size="md"
                  material="tinted"
                  className={GLASS.primary}
                  disabled={otherBusy}
                >
                  {otherBusy ? '探测中…' : '探测订阅'}
                </GlassButton>,
                async (e) => {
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
                },
              )}
              {featureGrid(meta?.features || [])}
              <Disclosure title="风控与稳定建议" icon={<AppIcon icon={InformationCircleIcon} />}>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  建议配置浏览器登录态 Cookie，并搭配住宅出口或伴侣扩展本地中继推送以提高稳定性。
                </p>
              </Disclosure>
            </Section>
          )}

          {activePlat === 'zhihu' && (
            <Section {...creationHeader} i={0} bodyClassName="space-y-4">
              {subscribeRow(
                <TextInput
                  size="lg"
                  value={zhihuInput}
                  onValueChange={setZhihuInput}
                  placeholder="粘贴专栏或个人主页链接，如 zhuanlan.zhihu.com/..."
                  wrapperClassName="w-full"
                />,
                <>
                  <GlassButton
                    aria-label="探测订阅"
                    type="submit"
                    size="md"
                    material="tinted"
                    className={GLASS.primary}
                    disabled={otherBusy}
                  >
                    {otherBusy ? '探测中…' : '探测订阅'}
                  </GlassButton>
                  <QuietButton
                    size="md"
                    className="!h-10"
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
                  </QuietButton>
                </>,
                async (e) => {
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
                },
              )}
              {featureGrid(meta?.features || [])}
            </Section>
          )}

          {activePlat === 'bluesky' && (
            <Section {...creationHeader} i={0} action={<Pill tone="ok">免登录直连</Pill>} bodyClassName="space-y-4">
              {subscribeRow(
                <TextInput
                  size="lg"
                  value={bskyInput}
                  onValueChange={setBskyInput}
                  placeholder="输入账号名，如 bsky.app 或 jay.bsky.team"
                  wrapperClassName="w-full"
                />,
                <GlassButton
                  aria-label="一键订阅"
                  type="submit"
                  size="md"
                  material="tinted"
                  className={GLASS.primary}
                  disabled={otherBusy}
                >
                  {otherBusy ? '订阅中…' : '一键订阅'}
                </GlassButton>,
                async (e) => {
                  e.preventDefault()
                  const raw = bskyInput.trim()
                  if (!raw) return toast.warning('请输入 Bluesky 账号名')
                  const url = /^https?:\/\//i.test(raw) ? raw : `https://bsky.app/profile/${raw.replace(/^@/, '')}`
                  setOtherBusy(true)
                  try {
                    await runSocialSubscribe({ url, fallbackName: raw, vaultDomain: 'bsky.app' })
                  } catch (err) {
                    toast.error((err as Error).message || '订阅失败')
                  } finally {
                    setOtherBusy(false)
                  }
                },
              )}
              {featureGrid(meta?.features || [])}
            </Section>
          )}

          {!meta && (
            <Panel i={0}>
              <EmptyState
                icon={<AppIcon icon={GlobalIcon} />}
                title={`${current.name} 暂无专属订阅表单`}
                hint="可在「总览」中粘贴链接，通过通用探测创建订阅源。"
              />
            </Panel>
          )}
        </div>

        {/* ── Inspector: readiness + credential ── */}
        <div className="min-w-0 space-y-5">
          <Section
            i={1}
            icon={<AppIcon icon={Shield01Icon} />}
            title={activePlat === 'x' ? '通道就绪度' : '就绪检查'}
            subtitle={`${checksReady} / ${checks.length} 项就绪`}
          >
            <div className="flex items-center gap-4">
              <Ring value={(checksReady / Math.max(1, checks.length)) * 100} size={64} stroke={6} tone={ringTone}>
                <span className="text-[13px] text-foreground">
                  {checksReady}
                  <span className="text-faint">/{checks.length}</span>
                </span>
              </Ring>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                  <StatusDot tone={currentStatus.tone} pulse={currentStatus.tone === 'ok'} />
                  {currentStatus.text}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {activePlat === 'x'
                    ? xPrimaryReady
                      ? '免登录通道在线，可直接订阅；增强通道按需启用。'
                      : '零登录主通道暂不可用，建议在凭据库启用增强通道。'
                    : `${current.source_count} 个订阅源 · ${current.auth_expired_count > 0 ? `${current.auth_expired_count} 个需重登` : '登录态无异常'}`}
                </p>
              </div>
            </div>

            <ul className="stagger mt-4 divide-y divide-border">
              {checks.map((c, idx) => (
                <li key={c.key} className="py-0">
                  {c.group && c.group !== checks[idx - 1]?.group && (
                    <SectionLabel className={idx === 0 ? 'pb-1' : 'pt-3 pb-1'}>{c.group}</SectionLabel>
                  )}
                  <div className="flex min-h-11 items-center justify-between gap-3 py-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <StatusDot tone={c.tone} />
                      <div className="min-w-0">
                        <div className={cx('truncate text-[13px]', c.ready ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                          {c.label}
                        </div>
                        {c.hint && <div className="truncate text-[11px] text-faint">{c.hint}</div>}
                      </div>
                    </div>
                    <Pill tone={c.tone}>{c.state}</Pill>
                  </div>
                </li>
              ))}
            </ul>
          </Section>

          <Panel i={2} className="space-y-4">
            <PanelHeader
              icon={<AppIcon icon={Key01Icon} />}
              title="凭据"
              subtitle={meta?.domain || '无需凭据'}
              action={
                meta?.domain ? (
                  <Pill tone={current.auth_expired_count > 0 ? 'warn' : current.has_credential ? 'ok' : 'neutral'} dot>
                    {current.auth_expired_count > 0 ? '已失效' : current.has_credential ? '已保存' : '未配置'}
                  </Pill>
                ) : (
                  <Pill tone="ok" dot>
                    免登录
                  </Pill>
                )
              }
            />

            <p className="text-xs leading-relaxed text-muted-foreground">{meta?.credHint || '该平台的凭据可在凭据库中管理。'}</p>

            <KeyValueList className="hairline-t">
              <KeyValue label="订阅源" value={<span className="tabular">{current.source_count}</span>} />
              <KeyValue
                label="登录态失效"
                value={
                  <span className={cx('tabular', current.auth_expired_count > 0 && 'text-warn')}>{current.auth_expired_count}</span>
                }
              />
            </KeyValueList>

            {current.auth_expired_count > 0 && (
              <InlineAlert tone="warn" title={`${current.auth_expired_count} 个订阅源登录态已失效`}>
                重新登录并更新凭据后，抓取会自动恢复。
              </InlineAlert>
            )}

            {meta?.domain &&
              (current.auth_expired_count > 0 || (!current.has_credential && current.id !== 'x') ? (
                <GlassButton
                  aria-label="前往凭据库配置"
                  size="md"
                  material="tinted"
                  className={cx('w-full', GLASS.accent)}
                  icon={<AppIcon icon={Key01Icon} />}
                  onClick={() => onJumpVault(meta.domain || '')}
                >
                  {current.auth_expired_count > 0 ? '前往凭据库重新登录' : '前往凭据库配置'}
                </GlassButton>
              ) : (
                <QuietButton size="md" className="w-full" onClick={() => onJumpVault(meta.domain || '')}>
                  <AppIcon icon={Key01Icon} />
                  {current.has_credential ? '管理凭据' : '配置凭据（可选增强）'}
                </QuietButton>
              ))}
          </Panel>
        </div>
      </div>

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
