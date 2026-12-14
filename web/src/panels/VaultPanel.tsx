import { useEffect, useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { toast } from '@/components/liquid-glass/glass-toast'
import { AppIcon, Delete02Icon, LockIcon, RefreshIcon } from '@/components/Icons'
import { ConfirmDialog } from '@/components/GlobalModals'
import { EmptyState, FieldRow, GLASS, Panel, PanelHeader, Pill } from '@/components/ui'
import { api, formatRelTime } from '@/lib/api'
import type { CredentialItem } from '@/lib/types'

type VaultPlat = 'x.com' | 'mp.weixin.qq.com' | 'xiaohongshu.com' | 'zhihu.com' | 'custom'

const VAULT_GUIDES: Record<VaultPlat, string> = {
  'x.com': '可填浏览器 Cookie（含 auth_token 与 ct0），或补充官方 API Bearer、自建镜像地址。',
  'mp.weixin.qq.com': '登录 mp.weixin.qq.com 后填入 Cookie 与 URL 中的 token 参数，或通过伴侣扩展一键同步。',
  'xiaohongshu.com': '填入浏览器 Cookie（含 a1 / web_session），建议配合住宅代理使用。',
  'zhihu.com': '填入浏览器 Cookie（含 z_c0），用于稳定拉取专栏与答主动态。',
  custom: '为任意需登录网站保存加密 Cookie、自定义请求头与代理出口。',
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

  // Platform-specific header fields
  const [xBearer, setXBearer] = useState('')
  const [xBridge, setXBridge] = useState('')
  const [xTapi, setXTapi] = useState('')
  const [wxToken, setWxToken] = useState('')
  const [customHeaders, setCustomHeaders] = useState('')

  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<CredentialItem | null>(null)

  useEffect(() => {
    if (!presetDomain) return
    if (
      presetDomain === 'x.com' ||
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

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Save Credential */}
      <Panel className="space-y-4 lg:col-span-7">
        <PanelHeader title="平台凭据与加速" subtitle="本地 AES-256-GCM 加密，永不明文回显" />

        <div className="overflow-x-auto no-scrollbar">
          <GlassTabs
            aria-label="凭据平台"
            size="md"
            value={plat}
            onValueChange={switchPlat}
            options={[
              { value: 'x.com', label: 'X' },
              { value: 'mp.weixin.qq.com', label: '公众号' },
              { value: 'xiaohongshu.com', label: '小红书' },
              { value: 'zhihu.com', label: '知乎' },
              { value: 'custom', label: '自定义' },
            ]}
          />
        </div>

        <p className="rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs text-muted-foreground">
          {VAULT_GUIDES[plat]}
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldRow label="目标域名">
            <GlassInput
              size="md"
              value={domain}
              onValueChange={setDomain}
              disabled={plat !== 'custom'}
              placeholder="如 example.com"
              className="w-full"
            />
          </FieldRow>
          <FieldRow label="备注名称">
            <GlassInput
              size="md"
              value={label}
              onValueChange={setLabel}
              placeholder="如 主账号"
              className="w-full"
            />
          </FieldRow>
        </div>

        <FieldRow label="Cookie">
          <textarea
            value={cookies}
            onChange={(e) => setCookies(e.target.value)}
            rows={3}
            className="plain-textarea font-mono text-xs"
            placeholder="粘贴浏览器 Cookie 字符串（支持伴侣扩展自动同步）"
          />
        </FieldRow>

        {plat === 'x.com' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FieldRow label="X API v2 Bearer">
              <GlassInput
                type="password"
                size="md"
                value={xBearer}
                onValueChange={setXBearer}
                placeholder="可选"
                className="w-full"
              />
            </FieldRow>
            <FieldRow label="镜像池地址" hint="逗号分隔">
              <GlassInput
                size="md"
                value={xBridge}
                onValueChange={setXBridge}
                placeholder="https://nitter..."
                className="w-full"
              />
            </FieldRow>
            <FieldRow label="托管网关 API Key">
              <GlassInput
                type="password"
                size="md"
                value={xTapi}
                onValueChange={setXTapi}
                placeholder="可选"
                className="w-full"
              />
            </FieldRow>
          </div>
        )}

        {plat === 'mp.weixin.qq.com' && (
          <FieldRow label="公众平台 Token">
            <GlassInput
              size="md"
              value={wxToken}
              onValueChange={setWxToken}
              placeholder="后台 URL 中的 token 数字串"
              className="w-full"
            />
          </FieldRow>
        )}

        {plat === 'custom' && (
          <FieldRow label="自定义请求头 (JSON)">
            <textarea
              value={customHeaders}
              onChange={(e) => setCustomHeaders(e.target.value)}
              rows={2}
              className="plain-textarea font-mono text-xs"
              placeholder='{"Authorization": "Bearer ..."}'
            />
          </FieldRow>
        )}

        <FieldRow label="专属出口代理" hint="可选">
          <GlassInput
            size="md"
            value={proxyUrl}
            onValueChange={setProxyUrl}
            placeholder="如 socks5://100.x.x.x:1080 或 http://..."
            className="w-full"
          />
        </FieldRow>

        <div className="flex justify-end">
          <GlassButton
            size="md"
            material="tinted"
            className={GLASS.primary}
            icon={<AppIcon icon={LockIcon} />}
            disabled={saving}
            onClick={saveCredential}
          >
            {saving ? '保存中…' : '加密保存'}
          </GlassButton>
        </div>
      </Panel>

      {/* Right: Saved Credentials */}
      <Panel className="space-y-4 lg:col-span-5">
        <PanelHeader
          title={`已保存凭据 (${credentials.length})`}
          action={
            <GlassButton
              size="sm"
              material="tinted"
              className={GLASS.subtle}
              aria-label="刷新凭据"
              icon={<AppIcon icon={RefreshIcon} />}
              onClick={() => void onRefresh()}
            />
          }
        />

        {credentials.length === 0 ? (
          <EmptyState title="暂无已存凭据" hint="公开网站与大部分平台零登录即可抓取，按需在此补充。" />
        ) : (
          <div className="space-y-2.5">
            {credentials.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 px-3.5 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-mono text-xs font-semibold text-foreground">{c.domain}</span>
                    <Pill tone="ok">已加密</Pill>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {c.label || c.domain}
                    {c.updated_at ? ` · ${formatRelTime(c.updated_at)}` : ''}
                  </div>
                </div>
                <GlassButton
                  size="sm"
                  material="tinted"
                  className={GLASS.subtle}
                  aria-label={`移除 ${c.domain}`}
                  icon={<AppIcon icon={Delete02Icon} />}
                  onClick={() => setDeleteTarget(c)}
                />
              </div>
            ))}
          </div>
        )}
      </Panel>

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
