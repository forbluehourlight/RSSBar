import {
  useId,
  useState,
  type ComponentProps,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import { GlassCounter } from '@/components/liquid-glass'
import { AppIcon, Copy01Icon, Tick02Icon } from '@/components/Icons'
import { copyText, formatRelTime } from '@/lib/api'
import { hideBrokenImage, hostOf, safeHref, safeMediaURL } from '@/lib/sanitize'
import type { PreviewItem } from '@/lib/types'

/* ════════════════════════════════════════════════════════════════════════════
 * RSSBar design system
 *
 *  - Containers are plain frosted panels (`.surface`) over the ambient aurora.
 *  - Liquid glass is reserved for controls (buttons, tabs, groups, switches…).
 *  - Spacing scale: 8 between controls · 12 between rows · 16/20 panel padding
 *    · 16 between panels. Radius: 20 panel · 14 inset · 10 control · full pill.
 *  - Type: 22/600 page title · 14/600 section title · 13 body · 12 meta · 11 micro.
 * ════════════════════════════════════════════════════════════════════════════ */

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export type Tone = 'neutral' | 'ok' | 'warn' | 'err' | 'accent'
export type PillTone = Tone

/** CSS colour for a tone (for SVG strokes / inline styles). */
export const toneColor: Record<Tone, string> = {
  neutral: 'var(--muted-foreground)',
  ok: 'var(--status-ok)',
  warn: 'var(--status-warn)',
  err: 'var(--status-err)',
  accent: 'var(--accent)',
}

const staggerStyle = (i?: number, style?: CSSProperties): CSSProperties | undefined =>
  i === undefined ? style : ({ ...(style || {}), ['--i' as string]: i } as CSSProperties)

/* ─────────────────────────────── Layout ─────────────────────────────── */

/** Page title row: title + one-line description on the leading edge, actions on the trailing edge. */
export function PageHeader({
  title,
  description,
  icon,
  meta,
  actions,
  className = '',
}: {
  title: ReactNode
  description?: ReactNode
  icon?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <header className={cx('anim-rise flex flex-wrap items-end justify-between gap-x-6 gap-y-3', className)}>
      <div className="flex min-w-0 items-center gap-3.5">
        {icon && (
          <span className="surface-strong hidden size-11 shrink-0 items-center justify-center rounded-[14px] text-foreground sm:flex [&_svg]:size-5">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-foreground">{title}</h1>
            {meta}
          </div>
          {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

/** Plain frosted container. Glass lives on the controls inside, never on the panel. */
export function Panel({
  children,
  className = '',
  padding = 'md',
  strong = false,
  i,
  style,
  as: Tag = 'section',
  ...rest
}: {
  children: ReactNode
  className?: string
  padding?: 'none' | 'sm' | 'md' | 'lg'
  strong?: boolean
  /** Stagger index for the entrance animation. */
  i?: number
  style?: CSSProperties
  as?: 'section' | 'div' | 'article' | 'aside'
} & Omit<ComponentProps<'div'>, 'children' | 'className' | 'style' | 'ref'>) {
  const pad = padding === 'none' ? '' : padding === 'sm' ? 'p-3 sm:p-4' : padding === 'lg' ? 'p-5 sm:p-6' : 'p-4 sm:p-5'
  return (
    <Tag
      className={cx(strong ? 'surface-strong' : 'surface', 'anim-rise rounded-[20px]', pad, className)}
      style={staggerStyle(i, style)}
      {...rest}
    >
      {children}
    </Tag>
  )
}

export function PanelHeader({
  title,
  subtitle,
  action,
  icon,
  className = '',
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  icon?: ReactNode
  className?: string
}) {
  return (
    <div className={cx('flex flex-wrap items-center justify-between gap-3', className)}>
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {icon && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-muted text-muted-foreground [&_svg]:size-4">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-[14px] leading-5 font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
          {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </div>
  )
}

/** Panel with a header and a body separated by a hairline. */
export function Section({
  title,
  subtitle,
  icon,
  action,
  children,
  className = '',
  bodyClassName = '',
  flush = false,
  i,
}: {
  title: ReactNode
  subtitle?: ReactNode
  icon?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  /** Body has no padding (for edge-to-edge lists / tables). */
  flush?: boolean
  i?: number
}) {
  return (
    <Panel padding="none" className={cx('flex min-w-0 flex-col', className)} i={i}>
      <PanelHeader title={title} subtitle={subtitle} icon={icon} action={action} className="hairline-b px-4 py-3.5 sm:px-5" />
      <div className={cx('min-h-0 flex-1', flush ? '' : 'p-4 sm:p-5', bodyClassName)}>{children}</div>
    </Panel>
  )
}

export function SectionLabel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={cx('text-[11px] font-medium tracking-wide text-faint', className)}>{children}</div>
}

export function Divider({ className = '' }: { className?: string }) {
  return <div role="separator" className={cx('h-px w-full bg-border', className)} />
}

/* ─────────────────────────────── Status ─────────────────────────────── */

const pillTones: Record<Tone, string> = {
  neutral: 'bg-muted text-muted-foreground border-border',
  ok: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  warn: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  err: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20',
  accent: 'bg-accent-soft text-blue-700 dark:text-blue-300 border-blue-500/20',
}

export function Pill({
  children,
  tone = 'neutral',
  className = '',
  dot = false,
}: {
  children: ReactNode
  tone?: Tone
  className?: string
  /** Leading status dot in the tone's colour. */
  dot?: boolean
}) {
  return (
    <span
      className={cx(
        'inline-flex h-5 items-center gap-1.5 rounded-full border px-2 text-[11px] leading-none font-medium whitespace-nowrap [&_svg]:size-3',
        pillTones[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

export function StatusDot({ tone = 'neutral', pulse = false }: { tone?: Tone; pulse?: boolean }) {
  const c =
    tone === 'ok'
      ? 'bg-ok text-ok'
      : tone === 'warn'
        ? 'bg-warn text-warn'
        : tone === 'err'
          ? 'bg-err text-err'
          : tone === 'accent'
            ? 'bg-accent text-accent'
            : 'bg-faint text-faint'
  return <span className={cx('inline-block size-1.5 shrink-0 rounded-full', c, pulse && 'pulse-dot')} />
}

export function InlineAlert({
  tone = 'neutral',
  title,
  children,
  action,
  className = '',
}: {
  tone?: Tone
  title?: ReactNode
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  const look: Record<Tone, string> = {
    neutral: 'border-border bg-muted text-muted-foreground',
    ok: 'border-emerald-500/20 bg-emerald-500/[0.07] text-emerald-800 dark:text-emerald-200',
    warn: 'border-amber-500/25 bg-amber-500/[0.08] text-amber-800 dark:text-amber-200',
    err: 'border-rose-500/25 bg-rose-500/[0.07] text-rose-800 dark:text-rose-200',
    accent: 'border-blue-500/20 bg-accent-soft text-blue-800 dark:text-blue-200',
  }
  return (
    <div className={cx('anim-fade flex items-start gap-3 rounded-[14px] border px-3.5 py-2.5 text-xs', look[tone], className)}>
      <span className="mt-[5px]">
        <StatusDot tone={tone} />
      </span>
      <div className="min-w-0 flex-1 leading-relaxed">
        {title && <div className="font-semibold">{title}</div>}
        {children && <div className={cx(title ? 'opacity-85' : '', 'break-words')}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

/* ─────────────────────────────── Data viz ─────────────────────────────── */

/** KPI tile: label, a big rolling number, a hint line and an optional visual (sparkline / ring). */
export function StatTile({
  label,
  value,
  unit,
  hint,
  icon,
  tone,
  visual,
  format,
  className = '',
  i,
  onClick,
}: {
  label: ReactNode
  value: number | string
  unit?: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  tone?: Tone
  visual?: ReactNode
  format?: Intl.NumberFormatOptions
  className?: string
  i?: number
  onClick?: () => void
}) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      style={staggerStyle(i)}
      className={cx(
        'surface anim-rise group @container relative flex min-w-0 flex-col justify-between gap-3 overflow-hidden rounded-[20px] p-4 text-left',
        onClick && 'lift cursor-pointer hover:border-border-strong',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
          {tone && <StatusDot tone={tone} pulse={tone === 'ok'} />}
          {icon && <span className="flex text-faint [&_svg]:size-3.5">{icon}</span>}
          <span className="truncate">{label}</span>
        </div>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1 text-[28px] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap text-foreground tabular">
            {typeof value === 'number' ? <GlassCounter value={value} format={format} /> : value}
            {unit && <span className="text-[13px] font-medium tracking-normal text-muted-foreground">{unit}</span>}
          </div>
          {hint && <div className="mt-2 truncate text-[11px] text-faint">{hint}</div>}
        </div>
        {visual && <div className="shrink-0 @max-[13rem]:hidden">{visual}</div>}
      </div>
    </Comp>
  )
}

/** Tiny smooth sparkline (SVG), draws itself on mount. */
export function Sparkline({
  data,
  tone = 'accent',
  width = 96,
  height = 32,
  fill = true,
  className = '',
}: {
  data: number[]
  tone?: Tone
  width?: number
  height?: number
  fill?: boolean
  className?: string
}) {
  const gid = useId().replace(/:/g, '')
  const pts = data.length > 1 ? data : [0, ...(data.length ? data : [0])]
  const max = Math.max(1, ...pts)
  const min = Math.min(0, ...pts)
  const step = width / (pts.length - 1)
  const y = (v: number) => height - 2 - ((v - min) / (max - min || 1)) * (height - 4)
  const coords = pts.map((v, idx) => [idx * step, y(v)] as const)
  // Catmull-Rom → cubic bezier for a soft line.
  let d = `M${coords[0][0]},${coords[0][1]}`
  for (let k = 0; k < coords.length - 1; k++) {
    const p0 = coords[k - 1] || coords[k]
    const p1 = coords[k]
    const p2 = coords[k + 1]
    const p3 = coords[k + 2] || p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`
  }
  const area = `${d} L${width},${height} L0,${height} Z`
  const color = toneColor[tone]
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={cx('overflow-visible', className)} aria-hidden>
      <defs>
        <linearGradient id={`sg-${gid}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <path d={area} fill={`url(#sg-${gid})`} className="anim-fade" />}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="anim-draw"
        style={{ ['--rb-len' as string]: width * 2 } as CSSProperties}
      />
      <circle cx={coords[coords.length - 1][0]} cy={coords[coords.length - 1][1]} r={2.5} fill={color} className="anim-pop" />
    </svg>
  )
}

/** Donut / ring gauge with animated sweep. `value` is 0–100. */
export function Ring({
  value,
  size = 56,
  stroke = 6,
  tone = 'ok',
  children,
  className = '',
}: {
  value: number
  size?: number
  stroke?: number
  tone?: Tone
  children?: ReactNode
  className?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={cx('relative inline-flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted-strong)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={toneColor[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / 100)}
          style={{ transition: 'stroke-dashoffset 1100ms var(--ease-out)' }}
        />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular">{children}</div>}
    </div>
  )
}

/** Horizontal meter (progress / share). */
export function Meter({
  value,
  max = 100,
  tone = 'accent',
  className = '',
  height = 6,
}: {
  value: number
  max?: number
  tone?: Tone
  className?: string
  height?: number
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <div className={cx('w-full overflow-hidden rounded-full bg-muted-strong', className)} style={{ height }}>
      <div
        className="anim-meter h-full rounded-full"
        style={{ width: `${pct}%`, background: toneColor[tone], transition: 'width 700ms var(--ease-out)' }}
      />
    </div>
  )
}

/** Segmented share bar: several tones side by side (e.g. ok / warn / err). */
export function ShareBar({
  segments,
  className = '',
  height = 6,
}: {
  segments: { value: number; tone: Tone; label?: string }[]
  className?: string
  height?: number
}) {
  const total = segments.reduce((a, s) => a + s.value, 0)
  return (
    <div className={cx('flex w-full gap-0.5 overflow-hidden rounded-full bg-muted-strong', className)} style={{ height }}>
      {total > 0 &&
        segments
          .filter((s) => s.value > 0)
          .map((s, idx) => (
            <div
              key={idx}
              title={s.label ? `${s.label} ${s.value}` : undefined}
              className="anim-meter h-full first:rounded-l-full last:rounded-r-full"
              style={{ width: `${(s.value / total) * 100}%`, background: toneColor[s.tone] }}
            />
          ))}
    </div>
  )
}

export interface BarDatum {
  label: string
  segments: { value: number; color: string; name: string }[]
  note?: string
}

/** Stacked vertical bar chart with hover read-out. Pure CSS, animated growth. */
export function BarChart({
  data,
  height = 120,
  className = '',
  showAxis = true,
}: {
  data: BarDatum[]
  height?: number
  className?: string
  showAxis?: boolean
}) {
  const [hover, setHover] = useState<number | null>(null)
  const totals = data.map((d) => d.segments.reduce((a, s) => a + s.value, 0))
  const max = Math.max(1, ...totals)
  const active = hover !== null ? data[hover] : null
  return (
    <div className={cx('relative', className)}>
      <div className="mb-2 flex h-4 items-center gap-3 text-[11px] text-muted-foreground tabular">
        {active ? (
          <>
            <span className="font-medium text-foreground">{active.label}</span>
            {active.segments.map((s) => (
              <span key={s.name} className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full" style={{ background: s.color }} />
                {s.name} {s.value}
              </span>
            ))}
            {active.note && <span className="text-faint">{active.note}</span>}
          </>
        ) : (
          data[0]?.segments.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full" style={{ background: s.color }} />
              {s.name}
            </span>
          ))
        )}
      </div>
      <div className="flex items-end gap-[3px]" style={{ height }} onMouseLeave={() => setHover(null)}>
        {data.map((d, idx) => {
          const total = totals[idx]
          const h = total > 0 ? Math.max(6, (total / max) * 100) : 3
          return (
            <div
              key={`${d.label}-${idx}`}
              onMouseEnter={() => setHover(idx)}
              className="group relative flex h-full min-w-0 flex-1 cursor-default items-end"
            >
              <div
                className={cx(
                  'anim-bar mx-auto flex w-full max-w-[22px] flex-col-reverse gap-px overflow-hidden rounded-[5px] transition-opacity duration-200',
                  hover !== null && hover !== idx && 'opacity-35',
                  total === 0 && 'bg-muted-strong',
                )}
                style={{ height: `${h}%`, ['--i' as string]: idx } as CSSProperties}
              >
                {total > 0 &&
                  d.segments.map((s) =>
                    s.value > 0 ? <div key={s.name} style={{ flexGrow: s.value, background: s.color }} /> : null,
                  )}
              </div>
            </div>
          )
        })}
      </div>
      {showAxis && data.length > 0 && (
        <div className="mt-1.5 flex justify-between text-[10px] text-faint tabular">
          <span>{data[0].label}</span>
          {data.length > 2 && <span>{data[Math.floor(data.length / 2)].label}</span>}
          <span>{data[data.length - 1].label}</span>
        </div>
      )}
    </div>
  )
}

/* ─────────────────────────────── Data rows ─────────────────────────────── */

/** Label on the leading edge, value on the trailing edge. */
export function KeyValue({
  label,
  value,
  mono = false,
  className = '',
}: {
  label: ReactNode
  value: ReactNode
  mono?: boolean
  className?: string
}) {
  return (
    <div className={cx('flex min-w-0 items-center justify-between gap-4 py-2 text-[13px]', className)}>
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className={cx('min-w-0 truncate text-right font-medium text-foreground', mono && 'font-mono text-xs')}>{value}</span>
    </div>
  )
}

export function KeyValueList({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={cx('divide-y divide-border', className)}>{children}</div>
}

/** Read-only value with an inline copy affordance (URLs, tokens, addresses). */
export function CopyField({
  label,
  value,
  copyLabel = '已复制',
  mono = true,
  className = '',
  secret = false,
}: {
  label?: ReactNode
  value: string
  copyLabel?: string
  mono?: boolean
  className?: string
  /** Mask the value until hovered. */
  secret?: boolean
}) {
  const [done, setDone] = useState(false)
  return (
    <div className={cx('min-w-0', className)}>
      {label && <div className="mb-1.5 text-[11px] font-medium text-faint">{label}</div>}
      <div className="group surface-inset flex h-9 min-w-0 items-center gap-2 rounded-[10px] pr-1 pl-3">
        <span
          className={cx(
            'min-w-0 flex-1 truncate text-xs text-foreground select-all',
            mono && 'font-mono',
            secret && 'blur-[3px] transition-[filter] duration-200 group-hover:blur-0',
          )}
          title={secret ? undefined : value}
        >
          {value || '—'}
        </span>
        <button
          type="button"
          aria-label="复制"
          disabled={!value}
          onClick={async () => {
            await copyText(value, copyLabel)
            setDone(true)
            window.setTimeout(() => setDone(false), 1400)
          }}
          className="flex size-7 shrink-0 items-center justify-center rounded-[8px] text-muted-foreground transition-colors hover:bg-muted-strong hover:text-foreground disabled:opacity-40 [&_svg]:size-3.5"
        >
          <span key={done ? 'y' : 'n'} className="anim-pop flex">
            <AppIcon icon={done ? Tick02Icon : Copy01Icon} />
          </span>
        </button>
      </div>
    </div>
  )
}

/* ─────────────────────────────── Fields ─────────────────────────────── */

export interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'onChange'> {
  value: string
  onValueChange: (val: string) => void
  size?: 'sm' | 'md' | 'lg'
  start?: ReactNode
  end?: ReactNode
  clearable?: boolean
  wrapperClassName?: string
}

const fieldBase =
  'border border-border-strong bg-surface/70 transition-[border-color,box-shadow,background-color] duration-200 hover:border-foreground/20 focus-within:border-ring focus-within:bg-surface focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--ring)_14%,transparent)]'

export function TextInput({
  value,
  onValueChange,
  size = 'md',
  start,
  end,
  clearable = true,
  wrapperClassName = '',
  className = '',
  disabled,
  ...rest
}: TextInputProps) {
  const h = size === 'sm' ? 'h-8 text-xs rounded-[10px]' : size === 'lg' ? 'h-10 text-[13px] rounded-[12px]' : 'h-9 text-[13px] rounded-[10px]'
  const showClear = clearable && value && !disabled
  return (
    <div className={cx('relative flex min-w-0 items-center', fieldBase, disabled && 'opacity-55', h, wrapperClassName)}>
      {start && <span className="pointer-events-none ml-3 flex shrink-0 items-center text-faint [&_svg]:size-3.5">{start}</span>}
      <input
        value={value}
        disabled={disabled}
        onChange={(e) => onValueChange(e.target.value)}
        className={cx(
          'h-full min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-faint',
          start ? 'pl-2' : 'pl-3',
          showClear || end ? 'pr-1' : 'pr-3',
          className,
        )}
        {...rest}
      />
      {showClear && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="清空"
          onClick={() => onValueChange('')}
          className="anim-pop mr-2 flex size-4 shrink-0 items-center justify-center rounded-full bg-muted-strong text-[10px] leading-none text-muted-foreground transition-colors hover:bg-foreground/15 hover:text-foreground"
        >
          ×
        </button>
      )}
      {end && <span className="mr-1.5 flex shrink-0 items-center">{end}</span>}
    </div>
  )
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size' | 'onChange'> {
  value: string
  onValueChange: (val: string) => void
  options: readonly { value: string; label: string; disabled?: boolean }[]
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export function SelectField({ value, onValueChange, options, size = 'md', className = '', disabled, ...rest }: SelectFieldProps) {
  const h =
    size === 'sm'
      ? 'h-8 pl-3 pr-8 text-xs rounded-[10px]'
      : size === 'lg'
        ? 'h-10 pl-3.5 pr-9 text-[13px] rounded-[12px]'
        : 'h-9 pl-3 pr-8 text-[13px] rounded-[10px]'
  return (
    <div className={cx('relative inline-flex min-w-0 items-center', className)}>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onValueChange(e.target.value)}
        className={cx(
          'clean-select w-full appearance-none border border-border-strong bg-surface/70 font-medium text-foreground outline-none transition-[border-color,box-shadow,background-color] duration-200 hover:border-foreground/20 focus:border-ring focus:bg-surface focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--ring)_14%,transparent)] disabled:cursor-not-allowed disabled:opacity-50',
          h,
        )}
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

export function FieldRow({
  label,
  hint,
  children,
  className = '',
}: {
  label: ReactNode
  hint?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cx('block min-w-0 space-y-1.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-foreground">{label}</span>
        {hint && <span className="truncate text-[11px] text-faint">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

/** Setting row: label + hint on the leading edge, its control on the trailing edge. */
export function SettingToggleRow({
  label,
  hint,
  control,
  icon,
  className = '',
}: {
  label: ReactNode
  hint?: ReactNode
  control: ReactNode
  icon?: ReactNode
  className?: string
}) {
  return (
    <div className={cx('flex min-h-11 items-center justify-between gap-4 py-2', className)}>
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-muted text-muted-foreground [&_svg]:size-4">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-foreground">{label}</div>
          {hint && <div className="text-[11px] leading-snug text-muted-foreground">{hint}</div>}
        </div>
      </div>
      <div className="flex shrink-0 items-center">{control}</div>
    </div>
  )
}

/* ─────────────────────────────── Buttons ─────────────────────────────── */

/** Quiet flat button for rows, lists and secondary actions (glass is for primary controls). */
export function QuietButton({
  children,
  variant = 'outline',
  size = 'sm',
  className = '',
  type = 'button',
  ...rest
}: {
  children?: ReactNode
  variant?: 'outline' | 'ghost' | 'danger' | 'solid' | 'accent'
  size?: 'xs' | 'sm' | 'md'
  className?: string
} & ComponentProps<'button'>) {
  const sz =
    size === 'xs'
      ? 'h-7 gap-1 px-2.5 text-xs rounded-[8px] [&_svg]:size-3.5'
      : size === 'sm'
        ? 'h-8 gap-1.5 px-3 text-xs rounded-[10px] [&_svg]:size-3.5'
        : 'h-9 gap-1.5 px-3.5 text-[13px] rounded-[10px] [&_svg]:size-4'
  const look =
    variant === 'solid'
      ? 'border border-transparent bg-foreground text-background hover:opacity-90'
      : variant === 'accent'
        ? 'border border-transparent bg-accent text-white hover:brightness-110'
        : variant === 'danger'
          ? 'border border-transparent text-rose-600 hover:bg-rose-500/10 dark:text-rose-400'
          : variant === 'ghost'
            ? 'border border-transparent text-muted-foreground hover:bg-muted-strong hover:text-foreground'
            : 'border border-border-strong bg-surface/60 text-foreground hover:bg-surface hover:border-foreground/20'
  return (
    <button
      type={type}
      className={cx(
        'inline-flex shrink-0 cursor-pointer items-center justify-center font-medium whitespace-nowrap transition-[background-color,border-color,color,opacity,transform] duration-200 outline-none active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0',
        sz,
        look,
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Square icon-only quiet button. Always pass an aria-label. */
export function IconButton({
  children,
  size = 'sm',
  variant = 'ghost',
  className = '',
  ...rest
}: {
  children: ReactNode
  size?: 'xs' | 'sm' | 'md'
  variant?: 'outline' | 'ghost' | 'danger'
  className?: string
} & ComponentProps<'button'> & { 'aria-label': string }) {
  const sq = size === 'xs' ? '!w-7 !px-0' : size === 'sm' ? '!w-8 !px-0' : '!w-9 !px-0'
  return (
    <QuietButton size={size} variant={variant} className={cx(sq, className)} title={rest['aria-label']} {...rest}>
      {children}
    </QuietButton>
  )
}

/** Small rounded chip for samples, quick picks and filters. */
export function Chip({
  children,
  active = false,
  className = '',
  ...rest
}: { children: ReactNode; active?: boolean; className?: string } & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.97] [&_svg]:size-3.5',
        active
          ? 'border-transparent bg-foreground text-background'
          : 'border-border bg-surface/50 text-muted-foreground hover:border-border-strong hover:bg-surface hover:text-foreground',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-[6px] border border-border-strong bg-surface/70 px-1.5 font-mono text-[10px] text-muted-foreground">
      {children}
    </kbd>
  )
}

/* ─────────────────────────────── Disclosure ─────────────────────────────── */

/** Animated height wrapper (grid-rows trick). */
export function Collapse({ open, children, className = '' }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cx('rb-collapse', className)} data-open={open ? 'true' : 'false'} aria-hidden={!open}>
      <div>{children}</div>
    </div>
  )
}

/** Animated replacement for <details>: a quiet header row that unfolds its content. */
export function Disclosure({
  title,
  hint,
  children,
  defaultOpen = false,
  icon,
  className = '',
}: {
  title: ReactNode
  hint?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  icon?: ReactNode
  className?: string
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={cx('surface-inset rounded-[14px]', className)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 rounded-[14px] px-3.5 py-2.5 text-left transition-colors hover:bg-muted"
      >
        <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-foreground [&_svg]:size-3.5 [&_svg]:text-faint">
          {icon}
          <span className="truncate">{title}</span>
          {hint && <span className="hidden truncate font-normal text-faint sm:inline">{hint}</span>}
        </span>
        <svg
          aria-hidden
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cx('size-3.5 shrink-0 text-muted-foreground transition-transform duration-300', open && 'rotate-180')}
          style={{ transitionTimingFunction: 'var(--ease-out)' }}
        >
          <path d="m6 8 4 4 4-4" />
        </svg>
      </button>
      <Collapse open={open}>
        <div className="px-3.5 pt-1 pb-3.5">{children}</div>
      </Collapse>
    </div>
  )
}

/* ─────────────────────────────── Feedback ─────────────────────────────── */

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={cx('skeleton rounded-[10px]', className)} />
}

export function EmptyState({
  title,
  hint,
  action,
  icon,
  className = '',
}: {
  title: string
  hint?: string
  action?: ReactNode
  icon?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cx(
        'anim-fade flex flex-col items-center justify-center rounded-[16px] border border-dashed border-border-strong px-6 py-12 text-center',
        className,
      )}
    >
      {icon && (
        <span className="surface-strong mb-4 flex size-12 items-center justify-center rounded-[14px] text-muted-foreground [&_svg]:size-5">
          {icon}
        </span>
      )}
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  )
}

/* ─────────────────────────────── Content ─────────────────────────────── */

export function PreviewCard({ item, onClick, i }: { item: PreviewItem; onClick?: () => void; i?: number }) {
  const href = safeHref(item.canonical_url)
  const img = safeMediaURL(item.image_url)
  const excerpt = (item.summary || item.content_text || '').replace(/\s+/g, ' ').trim().slice(0, 120)
  const domain = hostOf(item.canonical_url)

  return (
    <article
      onClick={onClick}
      style={staggerStyle(i)}
      className={cx(
        'anim-rise group flex gap-3 rounded-[14px] border border-border bg-surface/55 p-3 transition-[border-color,background-color,transform] duration-200 hover:border-border-strong hover:bg-surface',
        onClick && 'lift cursor-pointer',
      )}
    >
      <div className="min-w-0 flex-1">
        {href && !onClick ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="line-clamp-2 text-[13px] leading-snug font-medium text-foreground transition-colors hover:text-accent"
          >
            {item.title || '无标题'}
          </a>
        ) : (
          <div className="line-clamp-2 text-[13px] leading-snug font-medium text-foreground transition-colors group-hover:text-accent">
            {item.title || '无标题'}
          </div>
        )}
        {excerpt && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{excerpt}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-faint">
          {domain && <span className="max-w-[160px] truncate">{domain}</span>}
          {item.author && <span className="max-w-[140px] truncate">· {item.author}</span>}
          {item.published_at && <span>· {formatRelTime(item.published_at)}</span>}
        </div>
      </div>
      {img && (
        <img
          src={img}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => hideBrokenImage(e.currentTarget)}
          className="size-[68px] shrink-0 rounded-[10px] border border-border object-cover"
        />
      )}
    </article>
  )
}

/* ─────────────────────────────── Glass presets ─────────────────────────────── */

/** Background/text classes for `material="tinted"` liquid-glass controls. */
export const GLASS = {
  /** The page's main action: ink on light, paper on dark. */
  primary: 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950',
  /** Confirming / creating actions. */
  accent: 'bg-[#0a7cff] text-white dark:bg-[#3b9bff] dark:text-neutral-950',
  /** Soft secondary tinted glass. */
  subtle: 'bg-white/90 text-neutral-900 dark:bg-neutral-800/90 dark:text-neutral-100',
  /** GlassButtonGroup body. */
  group: 'bg-white/85 dark:bg-neutral-900/85',
  /** Destructive confirmation. */
  danger: 'bg-rose-600 text-white dark:bg-rose-500 dark:text-white',
} as const
