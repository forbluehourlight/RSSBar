import type { ComponentProps, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { formatRelTime } from '@/lib/api'
import { hideBrokenImage, hostOf, safeHref, safeMediaURL } from '@/lib/sanitize'
import type { PreviewItem } from '@/lib/types'

/** Minimalist plain surface container (Glass on controls, plain panels). */
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-border bg-surface p-4 sm:p-5 ${className}`}>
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
  neutral: 'bg-muted/80 text-muted-foreground border-border',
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${pillTones[tone]} ${className}`}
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

/** Crisp hairline text input — zero heavy pill shadows or glare. */
export interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'onChange'> {
  value: string
  onValueChange: (val: string) => void
  size?: 'sm' | 'md'
  start?: ReactNode
  clearable?: boolean
  wrapperClassName?: string
}

export function TextInput({
  value,
  onValueChange,
  size = 'md',
  start,
  clearable = true,
  wrapperClassName = '',
  className = '',
  disabled,
  ...rest
}: TextInputProps) {
  const h = size === 'sm' ? 'h-8 text-xs' : 'h-9 text-[13px]'
  return (
    <div
      className={`relative flex items-center rounded-xl border border-border-strong bg-background/80 transition-colors focus-within:border-ring focus-within:bg-surface focus-within:ring-2 focus-within:ring-ring/15 ${
        disabled ? 'opacity-55' : ''
      } ${h} ${wrapperClassName}`}
    >
      {start && <span className="pointer-events-none ml-2.5 flex shrink-0 items-center text-faint [&_svg]:size-3.5">{start}</span>}
      <input
        value={value}
        disabled={disabled}
        onChange={(e) => onValueChange(e.target.value)}
        className={`h-full min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-faint ${
          start ? 'pl-2' : 'pl-3'
        } ${clearable && value && !disabled ? 'pr-7' : 'pr-3'} ${className}`}
        {...rest}
      />
      {clearable && value && !disabled && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="清空"
          onClick={() => onValueChange('')}
          className="absolute right-2 flex size-4 items-center justify-center rounded-full text-xs text-faint transition-colors hover:bg-muted hover:text-foreground"
        >
          ×
        </button>
      )}
    </div>
  )
}

/** Crisp hairline select dropdown — clean native macOS/iOS ergonomics, zero floating pill glare. */
export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size' | 'onChange'> {
  value: string
  onValueChange: (val: string) => void
  options: readonly { value: string; label: string; disabled?: boolean }[]
  size?: 'sm' | 'md'
  className?: string
}

export function SelectField({
  value,
  onValueChange,
  options,
  size = 'md',
  className = '',
  disabled,
  ...rest
}: SelectFieldProps) {
  const h = size === 'sm' ? 'h-8 pl-2.5 pr-7 text-xs' : 'h-9 pl-3 pr-8 text-[13px]'
  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onValueChange(e.target.value)}
        className={`clean-select w-full appearance-none rounded-xl border border-border-strong bg-background/80 font-medium text-foreground outline-none transition-colors hover:border-foreground/25 focus:border-ring focus:bg-surface focus:ring-2 focus:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-50 ${h}`}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none absolute right-2.5 size-3.5 text-muted-foreground"
      >
        <path d="m6 8 4 4 4-4" />
      </svg>
    </div>
  )
}

/** Whisper-quiet flat button for table rows, list items, and secondary controls. */
export function QuietButton({
  children,
  variant = 'outline',
  size = 'sm',
  className = '',
  type = 'button',
  ...rest
}: {
  children?: ReactNode
  variant?: 'outline' | 'ghost' | 'danger' | 'solid'
  size?: 'xs' | 'sm' | 'md'
  className?: string
} & ComponentProps<'button'>) {
  const sz =
    size === 'xs'
      ? 'h-7 gap-1 px-2.5 text-xs [&_svg]:size-3.5'
      : size === 'sm'
        ? 'h-8 gap-1.5 px-3 text-xs [&_svg]:size-3.5'
        : 'h-9 gap-1.5 px-3.5 text-[13px] [&_svg]:size-4'
  const look =
    variant === 'solid'
      ? 'border border-transparent bg-foreground text-background hover:opacity-90'
      : variant === 'danger'
        ? 'border border-transparent text-rose-600 hover:bg-rose-500/10 dark:text-rose-400'
        : variant === 'ghost'
          ? 'border border-transparent text-muted-foreground hover:bg-muted hover:text-foreground'
          : 'border border-border-strong bg-surface text-foreground hover:bg-muted/70'

  return (
    <button
      type={type}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:shrink-0 ${sz} ${look} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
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
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-muted/35 px-5 py-10 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-xs text-muted-foreground">{hint}</p>}
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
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
          {item.author && <span className="max-w-[140px] truncate">{item.author}</span>}
          {item.published_at && <span>{formatRelTime(item.published_at)}</span>}
          {domain && <span className="max-w-[160px] truncate">{domain}</span>}
        </div>
      </div>
    </article>
  )
}

/** Minimalist glass class presets for signature Liquid Glass controls. */
export const GLASS = {
  primary: 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950',
  accent: 'bg-[#0071e3] text-white dark:bg-[#2997ff] dark:text-neutral-950',
  subtle: 'bg-white/95 text-neutral-900 dark:bg-neutral-800/95 dark:text-neutral-100',
  group: 'bg-white/95 dark:bg-neutral-900/95',
} as const
