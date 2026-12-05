// Author: Nahid Hasan Rayan (NHR)
// Monsoon Canopy signature graphics: the mark, rain and canopy, the countdown gauge,
// the date rail and status chips. Every colour is a token; nothing here is decorative
// to assistive technology unless it carries meaning.
import { useId, type ReactNode } from 'react'
import styles from '@/styles/canopy.module.css'

const cleanId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '')

export function PayungMark({ size = 32, tone = 'night' }: { size?: number; tone?: 'night' | 'bare' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className={styles.mark}>
      {tone === 'night' && <rect width="32" height="32" rx="9" fill="var(--night)" />}
      <path d="M6.5 17.5a9.5 9.5 0 0 1 19 0" fill="none" stroke="var(--mist)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M16 8v15a2.5 2.5 0 0 1-5 0" fill="none" stroke="var(--rain)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M9 5.5l-1 2M13 4.5l-1 2M21 4.5l-1 2M25 5.5l-1 2" stroke="var(--rain)" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
    </svg>
  )
}

export function Wordmark({ onNight = false, sub }: { onNight?: boolean; sub?: string }) {
  return (
    <span className={`${styles.wordmark} ${onNight ? styles.onNight : ''}`}>
      <PayungMark size={36} />
      <span className={styles.wordmarkText}>
        <span className={styles.wordmarkName}>Payung Siswa</span>
        {sub && <span className={styles.wordmarkSub}>{sub}</span>}
      </span>
    </span>
  )
}

type Arc = { width: number; height: number; cx: number; cy: number; r: number }
export const ARCS = {
  hero: { width: 1440, height: 860, cx: 893, cy: 1381, r: 893 },
  band: { width: 1472, height: 420, cx: 913, cy: 1090, r: 913 },
  panel: { width: 640, height: 900, cx: 400, cy: 1260, r: 620 },
  card: { width: 960, height: 360, cx: 760, cy: 760, r: 520 },
} satisfies Record<string, Arc>

/**
 * Fine diagonal rain that stops at one arc. Everything under the arc stays dry.
 * Rain drifts slowly along its own angle; reduced motion stops it.
 */
export function RainCanopy({ variant = 'hero', arc = true, className = '' }: { variant?: keyof typeof ARCS; arc?: boolean; className?: string }) {
  const id = cleanId(useId())
  const a = ARCS[variant]
  return (
    <svg
      aria-hidden="true"
      className={`${styles.rain} ${className}`}
      viewBox={`0 0 ${a.width} ${a.height}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <pattern id={`rain-${id}`} width="14" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
          <line x1="1" y1="0" x2="1" y2="13" stroke="var(--rain)" strokeWidth="1" strokeLinecap="round" />
        </pattern>
        <mask id={`dry-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width={a.width} height={a.height}>
          <rect width={a.width} height={a.height} fill="white" />
          <circle cx={a.cx} cy={a.cy} r={a.r + 6} fill="black" />
        </mask>
      </defs>
      <g mask={`url(#dry-${id})`} opacity="0.28">
        <rect className={styles.rainSheet} x="-60" y="-60" width={a.width + 120} height={a.height + 120} fill={`url(#rain-${id})`} />
      </g>
      {arc && <circle cx={a.cx} cy={a.cy} r={a.r} fill="none" stroke="var(--rain)" strokeWidth="1.5" opacity="0.9" />}
    </svg>
  )
}

const point = (cx: number, cy: number, r: number, f: number) => {
  const angle = Math.PI * (1 - Math.min(1, Math.max(0, f)))
  return [cx + r * Math.cos(angle), cy - r * Math.sin(angle)] as const
}
const arcPath = (cx: number, cy: number, r: number, from: number, to: number) => {
  const [x1, y1] = point(cx, cy, r, from)
  const [x2, y2] = point(cx, cy, r, to)
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
}

export interface GaugeProps {
  /** Elapsed fraction of the arc, 0 to 1. */
  progress: number
  /** Where the submit-by (Sun) and last-day (Ember) ticks sit, 0 to 1. */
  sunAt?: number
  emberAt?: number
  value: ReactNode
  unit: string
  label: string
  size?: 'sm' | 'md' | 'lg'
}

/** The canopy arc as a countdown. Fills once on load; the number is the meaning, colour supports it. */
export function CanopyGauge({ progress, sunAt, emberAt, value, unit, label, size = 'md' }: GaugeProps) {
  const W = 260, H = 161, cx = 130, cy = 145.6, r = 109.2, stroke = 11.7
  const tick = (f: number, tone: 'sun' | 'ember') => {
    const [x1, y1] = point(cx, cy, r - 19, f)
    const [x2, y2] = point(cx, cy, r + 19, f)
    return <line x1={x1} y1={y1} x2={x2} y2={y2} className={tone === 'sun' ? styles.tickSun : styles.tickEmber} strokeWidth="3" strokeLinecap="round" />
  }
  const [dx, dy] = point(cx, cy, r, progress)
  return (
    <div role="img" aria-label={label} className={`${styles.gauge} ${styles[`gauge_${size}`]}`}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className={styles.gaugeSvg}>
        <path d={arcPath(cx, cy, r, 0, 1)} fill="none" stroke="var(--night-track)" strokeWidth={stroke} strokeLinecap="round" />
        {progress > 0.005 && (
          <path d={arcPath(cx, cy, r, 0, progress)} fill="none" stroke="var(--rain)" strokeWidth={stroke} strokeLinecap="round" pathLength={1} className={styles.gaugeFill} />
        )}
        {typeof sunAt === 'number' && tick(sunAt, 'sun')}
        {typeof emberAt === 'number' && tick(emberAt, 'ember')}
        <circle cx={dx} cy={dy} r={stroke * 0.95} fill="var(--on-night)" />
      </svg>
      <span className={styles.gaugeReadout}>
        <span className={styles.gaugeValue}>{value}</span>
        <span className={styles.gaugeUnit}>{unit}</span>
      </span>
    </div>
  )
}

export type Tone = 'ok' | 'soon' | 'late' | 'neutral' | 'info'

export function StatusChip({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`${styles.chip} ${styles[`chip_${tone}`]}`}>{children}</span>
}

export interface RailPoint { label: string; date: string; tone: 'jade' | 'sun' | 'ember' | 'ink'; at: number }

/** Horizontal track with the key dates. Positions are fractions of the span. */
export function DateRail({ points, todayAt, todayLabel }: { points: RailPoint[]; todayAt?: number; todayLabel?: string }) {
  return (
    <div className={styles.rail}>
      <svg className={styles.railSvg} height="22" aria-hidden="true">
        <line x1="0%" x2="100%" y1="11" y2="11" stroke="var(--otl-subtle)" strokeWidth="6" strokeLinecap="round" />
        {typeof todayAt === 'number' && (
          <line x1="0%" x2={`${Math.max(0, Math.min(1, todayAt)) * 100}%`} y1="11" y2="11" stroke="var(--jade)" strokeWidth="6" strokeLinecap="round" />
        )}
        {points.map((p) => (
          <circle key={p.label} cx={`${Math.max(1.5, Math.min(98.5, p.at * 100))}%`} cy="11" r="7" className={styles[`dot_${p.tone}`]} stroke="var(--bg-surface)" strokeWidth="3" />
        ))}
      </svg>
      <ol className={styles.railLabels}>
        {points.map((p) => (
          <li key={p.label}>
            <span className={`${styles.railDot} ${styles[`dot_${p.tone}`]}`} aria-hidden="true" />
            <span className={styles.railDate}>{p.date}</span>
            <span className={styles.railLabel}>{p.label}</span>
          </li>
        ))}
      </ol>
      {todayLabel && <span className="sr-only">{todayLabel}</span>}
    </div>
  )
}
