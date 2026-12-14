import type { ReactNode } from 'react'
import { formatRelTime } from '@/lib/api'
import { hideBrokenImage, hostOf, safeHref, safeMediaURL } from '@/lib/sanitize'
import type { PreviewItem } from '@/lib/types'

/** Minimalist plain surface container (Glass on controls, plain panels). */
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-border bg-surface p-5 ${className}`}>
      {children}
    </section>
  )
}

export function PanelHeader({
  title,
  subtitle,
  action,
  className = '',
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  )
}

export function SectionLabel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`text-xs font-medium text-muted-foreground ${className}`}>{children}</div>
}

export type PillTone = 'neutral' | 'ok' | 'warn' | 'err' | 'accent'

const pillTones: Record<PillTone, string> = {
  neutral: 'bg-muted text-muted-foreground border-border',
  ok: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  warn: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  err: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20',
  accent: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
}

export function Pill({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode
  tone?: PillTone
  className?: string
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${pillTones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

export function StatusDot({ tone = 'neutral' }: { tone?: PillTone }) {
  const c =
    tone === 'ok'
      ? 'bg-emerald-500'
      : tone === 'warn'
        ? 'bg-amber-500'
        : tone === 'err'
          ? 'bg-rose-500'
          : tone === 'accent'
            ? 'bg-blue-500'
            : 'bg-faint'
  return <span className={`inline-block size-1.5 shrink-0 rounded-full ${c}`} />
}

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-muted/40 px-5 py-10 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-xs text-muted-foreground">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function FieldRow({
  label,
  hint,
  children,
  className = '',
}: {
  label: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-foreground">{label}</span>
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

export function SettingToggleRow({
  label,
  hint,
  control,
}: {
  label: string
  hint?: string
  control: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-foreground">{label}</div>
        {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  )
}

export function PreviewCard({
  item,
  onClick,
}: {
  item: PreviewItem
  onClick?: () => void
}) {
  const href = safeHref(item.canonical_url)
  const img = safeMediaURL(item.image_url)
  const excerpt = (item.summary || item.content_text || '').replace(/\s+/g, ' ').trim().slice(0, 110)
  const domain = hostOf(item.canonical_url)

  return (
    <article
      onClick={onClick}
      className={`group flex gap-3 rounded-xl border border-border bg-background/60 p-3 transition-colors hover:border-border-strong ${onClick ? 'cursor-pointer' : ''}`}
    >
      {img && (
        <img
          src={img}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => hideBrokenImage(e.currentTarget)}
          className="size-16 shrink-0 rounded-lg border border-border object-cover"
        />
      )}
      <div className="min-w-0 flex-1">
        {href && !onClick ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="line-clamp-2 text-[13px] font-medium leading-snug text-foreground hover:text-ring"
          >
            {item.title || '无标题'}
          </a>
        ) : (
          <div className="line-clamp-2 text-[13px] font-medium leading-snug text-foreground group-hover:text-ring">
            {item.title || '无标题'}
          </div>
        )}
        {excerpt && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{excerpt}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-faint">
          {item.author && <span className="truncate max-w-[140px]">{item.author}</span>}
          {item.published_at && <span>{formatRelTime(item.published_at)}</span>}
          {domain && <span className="truncate max-w-[160px]">{domain}</span>}
        </div>
      </div>
    </article>
  )
}

/** Standard minimalist glass class presets so every screen stays visually monochrome and restrained. */
export const GLASS = {
  primary: 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950',
  accent: 'bg-[#0071e3] text-white dark:bg-[#2997ff] dark:text-neutral-950',
  subtle: 'bg-white/90 text-neutral-900 dark:bg-neutral-800/90 dark:text-neutral-100',
  group: 'bg-white/92 dark:bg-neutral-900/90',
  danger: 'bg-rose-600 text-white dark:bg-rose-500 dark:text-white',
} as const
