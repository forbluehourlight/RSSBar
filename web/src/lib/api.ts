import { toast } from '@/components/liquid-glass/glass-toast'

export const STORAGE_KEYS = {
  token: 'rssbar_admin_token',
  theme: 'rssbar_theme',
  socialPlatform: 'rssbar_active_social_plat',
} as const

let onUnauthorizedCb: (() => void) | null = null

export function setUnauthorizedHandler(cb: () => void) {
  onUnauthorizedCb = cb
}

export function getToken(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.token) || ''
  } catch {
    return ''
  }
}

export function saveToken(token: string) {
  try {
    if (token) localStorage.setItem(STORAGE_KEYS.token, token)
    else localStorage.removeItem(STORAGE_KEYS.token)
  } catch {}
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {})
  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  const token = getToken()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const res = await fetch(path, { ...init, headers })
  if (res.status === 401) {
    onUnauthorizedCb?.()
    throw new ApiError('需要验证管理密钥', 401)
  }

  const ct = res.headers.get('content-type') || ''
  const data = ct.includes('application/json') ? await res.json().catch(() => ({})) : await res.text()
  if (!res.ok) {
    const msg =
      typeof data === 'object' && data !== null && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : typeof data === 'string' && data.trim()
          ? data.slice(0, 180)
          : `请求失败 (${res.status})`
    throw new ApiError(msg, res.status)
  }
  return data as T
}

export async function downloadOPML(): Promise<void> {
  const headers = new Headers()
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const res = await fetch('/opml.xml', { headers })
  if (res.status === 401) {
    onUnauthorizedCb?.()
    throw new ApiError('需要验证管理密钥', 401)
  }
  if (!res.ok) {
    throw new ApiError(`导出 OPML 失败 (${res.status})`, res.status)
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'rssbar-subscriptions.opml'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  toast.success('已导出 OPML')
}

export async function copyText(text: string, label = '已复制') {
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    toast.success(label)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
    toast.success(label)
  }
}

export function formatRelTime(isoStr?: string): string {
  if (!isoStr) return '刚刚'
  const d = new Date(isoStr)
  if (Number.isNaN(d.getTime())) return String(isoStr).slice(0, 16)
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000)
  if (diffSec < 60) return '刚刚'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`
  if (diffSec < 86400 * 30) return `${Math.floor(diffSec / 86400)} 天前`
  return d.toLocaleDateString('zh-CN')
}

export function formatNextFetch(isoStr?: string): string {
  if (!isoStr) return '待调度'
  const d = new Date(isoStr)
  if (Number.isNaN(d.getTime())) return '待调度'
  const diffSec = Math.round((d.getTime() - Date.now()) / 1000)
  if (diffSec <= 15) return '即将更新'
  if (diffSec < 60) return `${diffSec} 秒后`
  if (diffSec < 3600) return `${Math.ceil(diffSec / 60)} 分钟后`
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600)
    const m = Math.round((diffSec % 3600) / 60)
    return m > 0 ? `${h}h ${m}m 后` : `${h} 小时后`
  }
  return `${Math.round(diffSec / 86400)} 天后`
}

export function formatPollInterval(sec?: number): string {
  if (!sec || sec <= 0) return '30 分钟'
  const mins = Math.max(1, Math.round(sec / 60))
  if (mins < 60) return `${mins} 分钟`
  if (mins % 60 === 0) return `${mins / 60} 小时`
  return `${(mins / 60).toFixed(1)} 小时`
}

export function formatUptime(sec?: number): string {
  if (!sec || sec <= 0) return '-'
  const d = Math.floor(sec / 86400)
  const h = Math.floor((sec % 86400) / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

export const POLL_OPTIONS = [
  { value: '0', label: '默认（30 分钟）' },
  { value: '1', label: '每 1 分钟' },
  { value: '5', label: '每 5 分钟' },
  { value: '10', label: '每 10 分钟' },
  { value: '15', label: '每 15 分钟' },
  { value: '30', label: '每 30 分钟' },
  { value: '60', label: '每 1 小时' },
  { value: '180', label: '每 3 小时' },
  { value: '360', label: '每 6 小时' },
  { value: '720', label: '每 12 小时' },
  { value: '1440', label: '每 24 小时' },
] as const

export const LANG_OPTIONS = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁体中文' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'es', label: 'Español' },
] as const

export const SCOPE_OPTIONS = [
  { value: '1', label: '标题 + 正文' },
  { value: '0', label: '仅翻译标题' },
] as const

export const LLM_PRESETS = [
  { id: 'deepseek', label: 'DeepSeek', base_url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { id: 'openai', label: 'OpenAI', base_url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { id: 'gemini', label: 'Gemini', base_url: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
  { id: 'openrouter', label: 'OpenRouter', base_url: 'https://openrouter.ai/api/v1', model: 'google/gemini-2.5-flash' },
  { id: 'siliconflow', label: '硅基流动', base_url: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-7B-Instruct' },
  { id: 'ollama', label: 'Ollama', base_url: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:7b' },
] as const

export function langLabel(code?: string): string {
  return LANG_OPTIONS.find((l) => l.value === code)?.label || code || '简体中文'
}
