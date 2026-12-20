import { useEffect, useMemo, useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import {
  AppIcon,
  Clock01Icon,
  Delete02Icon,
  Edit02Icon,
  Globe02Icon,
  Key01Icon,
  LockIcon,
  LockKeyIcon,
  RefreshIcon,
  Shield01Icon,
} from '@/components/Icons'
import { ConfirmDialog } from '@/components/GlobalModals'
import {
  Collapse,
  EmptyState,
  FieldRow,
  GLASS,
  IconButton,
  InlineAlert,
  PageHeader,
  Pill,
  QuietButton,
  Section,
  SectionLabel,
  StatTile,
  TextInput,
} from '@/components/ui'
import { api, formatRelTime } from '@/lib/api'
import type { CredentialItem } from '@/lib/types'

type VaultPlat = 'x.com' | 't.me' | 'mp.weixin.qq.com' | 'xiaohongshu.com' | 'zhihu.com' | 'custom'

const VAULT_GUIDES: Record<VaultPlat, string> = {
  'x.com': '可填浏览器 Cookie（含 auth_token 与 ct0），或补充官方 API Bearer、自建镜像地址。',
  't.me': '公开频道免登录直连；仅当 VPS 无法直连 t.me 或频道关闭网页预览时，在此配置自建镜像或代理出口。',
  'mp.weixin.qq.com': '登录 mp.weixin.qq.com 后填入 Cookie 与 URL 中的 token 参数，或通过伴侣扩展一键同步。',
  'xiaohongshu.com': '填入浏览器 Cookie（含 a1 / web_session），建议配合住宅代理使用。',
  'zhihu.com': '填入浏览器 Cookie（含 z_c0），用于稳定拉取专栏与答主动态。',
  custom: '为任意需登录网站保存加密 Cookie、自定义请求头与代理出口。',
}

const KNOWN_PLATS: Record<string, string> = {
  'x.com': 'X',
  't.me': 'Telegram',
  'mp.weixin.qq.com': '公众号',
  'xiaohongshu.com': '小红书',
  'zhihu.com': '知乎',
}

/** Credentials untouched for this long are flagged as possibly expired. */
const STALE_DAYS = 30
const DAY_MS = 86_400_000

const ageDays = (iso?: string) => {
  if (!iso) return null
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return null
  return Math.max(0, (Date.now() - t) / DAY_MS)
}

const initialOf = (domain: string) => {
  const d = domain.replace(/^www\./i, '').trim()
  return (d[0] || '?').toUpperCase()
}

interface VaultPanelProps {
  credentials: CredentialItem[]
  presetDomain: string
  onClearPresetDomain: () => void
  onRefresh: () => Promise<void>
}

export function VaultPanel({
  credentials,
  presetDomain,
  onClearPresetDomain,
  onRefresh,
}: VaultPanelProps) {
  const [plat, setPlat] = useState<VaultPlat>('x.com')
  const [domain, setDomain] = useState('x.com')
  const [label, setLabel] = useState('')
  const [cookies, setCookies] = useState('')
  const [proxyUrl, setProxyUrl] = useState('')

  const [xBearer, setXBearer] = useState('')
  const [xBridge, setXBridge] = useState('')
  const [xTapi, setXTapi] = useState('')
  const [tgBridge, setTgBridge] = useState('')
  const [wxToken, setWxToken] = useState('')
  const [customHeaders, setCustomHeaders] = useState('')

  const [saving, setSaving] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<CredentialItem | null>(null)

  /** Point the form at a domain (same routing as an incoming presetDomain). */
  const targetDomain = (dom: string) => {
    if (
      dom === 'x.com' ||
      dom === 't.me' ||
      dom === 'mp.weixin.qq.com' ||
      dom === 'xiaohongshu.com' ||
      dom === 'zhihu.com'
    ) {
      setPlat(dom)
      setDomain(dom)
    } else {
      setPlat('custom')
      setDomain(dom)
    }
    document.getElementById('vault-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  useEffect(() => {
    if (!presetDomain) return
    if (
      presetDomain === 'x.com' ||
      presetDomain === 't.me' ||
      presetDomain === 'mp.weixin.qq.com' ||
      presetDomain === 'xiaohongshu.com' ||
      presetDomain === 'zhihu.com'
    ) {
      setPlat(presetDomain)
      setDomain(presetDomain)
    } else {
      setPlat('custom')
      setDomain(presetDomain)
    }
    onClearPresetDomain()
  }, [presetDomain, onClearPresetDomain])

  const switchPlat = (next: VaultPlat) => {
    setPlat(next)
    setDomain(next === 'custom' ? '' : next)
  }

  const saveCredential = async () => {
    const dom = (plat === 'custom' ? domain : plat).trim()
    if (!dom) {
      toast.warning('请填写目标域名')
      return
    }
    let headers: Record<string, string> | undefined
    if (plat === 'x.com') {
      const h: Record<string, string> = {}
      if (xBearer.trim()) h['X-Bearer-Token'] = xBearer.trim()
      if (xBridge.trim()) h['X-Bridge-URL'] = xBridge.trim()
      if (xTapi.trim()) h['X-API-Key'] = xTapi.trim()
      if (Object.keys(h).length) headers = h
    } else if (plat === 't.me') {
      if (tgBridge.trim()) headers = { 'X-Telegram-Bridge-URL': tgBridge.trim() }
      if (!cookies.trim() && !tgBridge.trim() && !proxyUrl.trim()) {
        toast.warning('请至少填写自建镜像地址、出口代理或 Cookie')
        return
      }
    } else if (plat === 'mp.weixin.qq.com') {
      if (wxToken.trim()) headers = { 'X-WeChat-Token': wxToken.trim() }
    } else if (plat === 'custom' && customHeaders.trim()) {
      try {
        const parsed = JSON.parse(customHeaders.trim())
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          toast.warning('自定义请求头需为 JSON 对象')
          return
        }
        headers = parsed as Record<string, string>
      } catch {
        toast.warning('自定义请求头 JSON 格式有误')
        return
      }
    }

    setSaving(true)
    try {
      const res = await api<{ revived_sources?: number }>('/api/v1/credentials', {
        method: 'POST',
        body: JSON.stringify({
          domain: dom,
          label: label.trim() || dom,
          cookies: cookies.trim(),
          headers,
          proxy_url: proxyUrl.trim(),
        }),
      })
      const revived = res.revived_sources || 0
      toast.success(revived > 0 ? `已加密保存，恢复 ${revived} 个订阅源` : '已加密保存凭据')
      setCookies('')
      setXBearer('')
      setXTapi('')
      setTgBridge('')
      setWxToken('')
      await onRefresh()
    } catch (err) {
      toast.error((err as Error).message || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const deleteCredential = async () => {
    if (!deleteTarget) return
    await api(`/api/v1/credentials/${deleteTarget.id}`, { method: 'DELETE' })
    toast.success(`已移除 ${deleteTarget.domain}`)
    setDeleteTarget(null)
    await onRefresh()
  }

  const refresh = async () => {
    setRefreshing(true)
    try {
      await onRefresh()
    } finally {
      setRefreshing(false)
    }
  }

  /* ── Derived summary ── */
  const stats = useMemo(() => {
    let stale = 0
    let platforms = 0
    let latest: string | undefined
    let latestT = -Infinity
    for (const c of credentials) {
      const age = ageDays(c.updated_at)
      if (age !== null && age > STALE_DAYS) stale += 1
      if (KNOWN_PLATS[c.domain]) platforms += 1
      const t = c.updated_at ? new Date(c.updated_at).getTime() : NaN
      if (Number.isFinite(t) && t > latestT) {
        latestT = t
        latest = c.updated_at
      }
    }
    return { stale, platforms, custom: credentials.length - platforms, latest }
  }, [credentials])

  const sorted = useMemo(
    () =>
      [...credentials].sort((a, b) => {
        const ta = a.updated_at ? new Date(a.updated_at).getTime() : 0
        const tb = b.updated_at ? new Date(b.updated_at).getTime() : 0
        return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0)
      }),
    [credentials],
  )

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<AppIcon icon={LockIcon} />}
        title="凭据"
        description="为需登录的平台保存加密 Cookie、请求头与专属出口代理"
        meta={
          <Pill tone="ok" dot>
            AES-256-GCM
          </Pill>
        }
        actions={
          <QuietButton size="sm" aria-label="刷新凭据" onClick={() => void refresh()} disabled={refreshing}>
            <AppIcon icon={RefreshIcon} className={refreshing ? 'spin' : undefined} />
            刷新
          </QuietButton>
        }
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile i={0} label="已存凭据" icon={<AppIcon icon={Key01Icon} />} value={credentials.length} unit="个" hint="本地加密，永不明文回显" />
        <StatTile
          i={1}
          label="内置平台"
          icon={<AppIcon icon={Shield01Icon} />}
          value={stats.platforms}
          unit="/ 4"
          hint={stats.custom > 0 ? `另有 ${stats.custom} 个自定义域名` : 'X · 公众号 · 小红书 · 知乎'}
        />
        <StatTile
          i={2}
          label="可能过期"
          icon={<AppIcon icon={Clock01Icon} />}
          tone={stats.stale > 0 ? 'warn' : undefined}
          value={stats.stale}
          unit="个"
          hint={`超过 ${STALE_DAYS} 天未更新`}
        />
        <StatTile
          i={3}
          label="最近更新"
          icon={<AppIcon icon={RefreshIcon} />}
          value={stats.latest ? formatRelTime(stats.latest) : '—'}
          hint={stats.latest ? new Date(stats.latest).toLocaleString() : '尚无记录'}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* ── Add credential ── */}
        <div id="vault-form" className="min-w-0 scroll-mt-6">
        <Section
          i={4}
          icon={<AppIcon icon={LockKeyIcon} />}
          title="添加凭据"
          subtitle="同域名再次保存即覆盖旧凭据"
          bodyClassName="space-y-5"
        >
          <div className="max-w-full overflow-x-auto no-scrollbar py-0.5">
            <GlassTabs
              aria-label="凭据平台"
              size="md"
              value={plat}
              onValueChange={switchPlat}
              options={[
                { value: 'x.com', label: 'X' },
                { value: 't.me', label: 'Telegram' },
                { value: 'mp.weixin.qq.com', label: '公众号' },
                { value: 'xiaohongshu.com', label: '小红书' },
                { value: 'zhihu.com', label: '知乎' },
                { value: 'custom', label: '自定义' },
              ]}
            />
          </div>

          <InlineAlert key={plat} tone="accent">
            {VAULT_GUIDES[plat]}
          </InlineAlert>

          {/* Target */}
          <div className="space-y-3">
            <SectionLabel>目标</SectionLabel>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldRow label="目标域名" hint={plat !== 'custom' ? '由平台决定' : undefined}>
                <TextInput
                  value={domain}
                  onValueChange={setDomain}
                  disabled={plat !== 'custom'}
                  start={<AppIcon icon={Globe02Icon} />}
                  placeholder="如 example.com"
                  className="font-mono text-xs"
                />
              </FieldRow>
              <FieldRow label="备注名称">
                <TextInput value={label} onValueChange={setLabel} placeholder="如 主账号" />
              </FieldRow>
            </div>
          </div>

          {/* Secrets */}
          <div className="space-y-3 hairline-t pt-5">
            <SectionLabel>认证材料</SectionLabel>
            <FieldRow
              label="Cookie"
              hint={plat === 't.me' ? '公开频道免登录，可留空' : '保存后清空输入框'}
            >
              <textarea
                value={cookies}
                onChange={(e) => setCookies(e.target.value)}
                rows={3}
                className="plain-textarea font-mono text-xs"
                placeholder={
                  plat === 't.me'
                    ? '公开频道无需填写；仅自建私有镜像需鉴权时选填'
                    : '粘贴浏览器 Cookie 字符串（支持伴侣扩展自动同步）'
                }
              />
            </FieldRow>

            <div>
            <Collapse open={plat === 'x.com'}>
              <div className="-mx-1 grid grid-cols-1 gap-3 px-1 pt-1 pb-1 sm:grid-cols-3">
                <FieldRow label="X API v2 Bearer">
                  <TextInput type="password" value={xBearer} onValueChange={setXBearer} placeholder="可选" />
                </FieldRow>
                <FieldRow label="镜像池地址" hint="逗号分隔">
                  <TextInput value={xBridge} onValueChange={setXBridge} placeholder="https://nitter..." />
                </FieldRow>
                <FieldRow label="托管网关 Key">
                  <TextInput type="password" value={xTapi} onValueChange={setXTapi} placeholder="可选" />
                </FieldRow>
              </div>
            </Collapse>

            <Collapse open={plat === 't.me'}>
              <div className="-mx-1 px-1 pt-1 pb-1">
                <FieldRow label="自建镜像地址" hint="可选，逗号分隔（如 https://tg-mirror.example.com）">
                  <TextInput value={tgBridge} onValueChange={setTgBridge} placeholder="留空则直连 t.me/s/ 零登录预览" className="font-mono text-xs" />
                </FieldRow>
              </div>
            </Collapse>

            <Collapse open={plat === 'mp.weixin.qq.com'}>
              <div className="-mx-1 px-1 pt-1 pb-1">
                <FieldRow label="公众平台 Token">
                  <TextInput value={wxToken} onValueChange={setWxToken} placeholder="后台 URL 中的 token 数字串" />
                </FieldRow>
              </div>
            </Collapse>

            <Collapse open={plat === 'custom'}>
              <div className="-mx-1 px-1 pt-1 pb-1">
                <FieldRow label="自定义请求头 (JSON)">
                  <textarea
                    value={customHeaders}
                    onChange={(e) => setCustomHeaders(e.target.value)}
                    rows={2}
                    className="plain-textarea font-mono text-xs"
                    placeholder='{"Authorization": "Bearer ..."}'
                  />
                </FieldRow>
              </div>
            </Collapse>
            </div>
          </div>

          {/* Network */}
          <div className="space-y-3 hairline-t pt-5">
            <SectionLabel>网络</SectionLabel>
            <FieldRow label="专属出口代理" hint="可选">
              <TextInput
                value={proxyUrl}
                onValueChange={setProxyUrl}
                placeholder="如 socks5://100.x.x.x:1080 或 http://..."
                className="font-mono text-xs"
              />
            </FieldRow>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 hairline-t pt-4">
            <span className="flex items-center gap-1.5 text-[11px] text-faint [&_svg]:size-3.5">
              <AppIcon icon={Shield01Icon} />
              本地 AES-256-GCM 加密存储
            </span>
            <GlassButton
              aria-label="加密保存"
              size="md"
              material="tinted"
              className={GLASS.primary}
              icon={<AppIcon icon={LockIcon} />}
              iconPosition="start"
              disabled={saving}
              onClick={saveCredential}
            >
              {saving ? '保存中…' : '加密保存'}
            </GlassButton>
          </div>
        </Section>
        </div>

        {/* ── Saved credentials ── */}
        <Section
          i={5}
          icon={<AppIcon icon={Key01Icon} />}
          title="已保存凭据"
          subtitle="密钥仅用于抓取请求，不会回显"
          action={<Pill>{credentials.length} 个</Pill>}
          className="lg:sticky lg:top-6"
          flush
        >
          {credentials.length === 0 ? (
            <div className="p-4 sm:p-5">
              <EmptyState
                icon={<AppIcon icon={LockKeyIcon} />}
                title="暂无已存凭据"
                hint="公开网站与大部分平台零登录即可抓取，按需在此补充。"
              />
            </div>
          ) : (
            <ul className="stagger max-h-[720px] divide-y divide-border overflow-y-auto thin-scroll">
              {sorted.map((c) => {
                const age = ageDays(c.updated_at)
                const stale = age !== null && age > STALE_DAYS
                const platName = KNOWN_PLATS[c.domain]
                return (
                  <li
                    key={c.id}
                    className="group flex min-h-[60px] items-center gap-3 px-4 py-3 transition-colors hover:bg-muted sm:px-5"
                  >
                    <span
                      aria-hidden
                      className={
                        'flex size-9 shrink-0 items-center justify-center rounded-[11px] text-[13px] font-semibold ' +
                        (platName ? 'bg-accent-soft text-accent' : 'bg-muted-strong text-muted-foreground')
                      }
                    >
                      {initialOf(c.domain)}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-mono text-xs font-semibold text-foreground">{c.domain}</span>
                        {platName && <span className="hidden shrink-0 text-[11px] text-faint sm:inline">{platName}</span>}
                      </div>
                      <div className="mt-1 flex min-w-0 items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="truncate">{c.label || c.domain}</span>
                        <span className="text-faint">·</span>
                        <span className="shrink-0 font-mono tracking-[0.18em] text-faint select-none" aria-label="已隐藏的密钥">
                          ••••••••
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {stale ? (
                        <Pill tone="warn" dot>
                          可能过期
                        </Pill>
                      ) : (
                        <Pill tone="ok" dot>
                          已加密
                        </Pill>
                      )}
                      <span className="text-[11px] text-faint tabular">
                        {c.updated_at ? formatRelTime(c.updated_at) : '—'}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <IconButton
                        size="xs"
                        aria-label={`更新 ${c.domain}`}
                        onClick={() => targetDomain(c.domain)}
                      >
                        <AppIcon icon={Edit02Icon} />
                      </IconButton>
                      <IconButton
                        size="xs"
                        variant="danger"
                        aria-label={`移除 ${c.domain}`}
                        onClick={() => setDeleteTarget(c)}
                      >
                        <AppIcon icon={Delete02Icon} />
                      </IconButton>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`移除「${deleteTarget?.domain || ''}」凭据？`}
        description="移除后该域名将回退至免登录通道抓取。"
        confirmLabel="移除"
        onConfirm={deleteCredential}
      />
    </div>
  )
}
