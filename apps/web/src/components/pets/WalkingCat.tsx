// Author: Nahid Hasan Rayan (NHR)
'use client'
// Amber, the Payung cat. A small fluffy ginger cat walks along the edges of the screen, turns the
// corners, vanishes in a puff, and comes back five seconds later from somewhere else.
// Decorative only: hidden from assistive technology and never in the way of a tap. It shows on
// every device and screen; the one off switch is in Settings, which also meets WCAG 2.2.2 (pause).
// Clicking it with a mouse gets a heart.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/useStore'
import styles from '@/styles/cat.module.css'

const W = 52
const H = 40
const SPEED_DESKTOP = 58
const SPEED_PHONE = 44
const AWAY_MS = 5000
const FADE_MS = 450
const CORNER = 26

/** A cloud outline around an ellipse: little bumps read as fur. */
function fluff(cx: number, cy: number, rx: number, ry: number, bumps: number, depth: number): string {
  const pts: string[] = []
  let xc0 = 0
  let yc0 = 0
  for (let i = 0; i <= bumps; i++) {
    const a0 = (i / bumps) * Math.PI * 2
    const a1 = ((i + 0.5) / bumps) * Math.PI * 2
    const x0 = cx + rx * Math.cos(a0)
    const y0 = cy + ry * Math.sin(a0)
    const xc = cx + (rx + depth) * Math.cos(a1)
    const yc = cy + (ry + depth) * Math.sin(a1)
    if (i === 0) pts.push(`M${x0.toFixed(2)} ${y0.toFixed(2)}`)
    else pts.push(`Q${xc0.toFixed(2)} ${yc0.toFixed(2)} ${x0.toFixed(2)} ${y0.toFixed(2)}`)
    xc0 = xc
    yc0 = yc
  }
  return pts.join(' ') + 'Z'
}
const BODY = fluff(31, 29, 17, 10.5, 16, 2.2)
const HEAD = fluff(48, 19, 10.5, 9.5, 13, 1.8)

/** Amber herself. Also shown, larger, on the feedback thank-you page. */
export function CatSvg({ width = W, height = H, className = styles.svg }: { width?: number; height?: number; className?: string } = {}) {
  return (
    <svg viewBox="0 0 64 48" width={width} height={height} className={className} aria-hidden="true" focusable="false">
      <g className={styles.tail}>
        <path d="M15 28 C 8 26, 4 18, 7 9" fill="none" stroke="var(--night)" strokeWidth="9" strokeLinecap="round" />
        <path d="M15 28 C 8 26, 4 18, 7 9" fill="none" stroke="var(--sun)" strokeWidth="6" strokeLinecap="round" />
        <path d="M7.4 12 L6.8 8.6" stroke="var(--bg-surface)" strokeWidth="4" strokeLinecap="round" />
      </g>
      <g className={styles.legFront} opacity="0.8">
        <rect x="22" y="31" width="5.5" height="13" rx="2.75" fill="var(--sun)" stroke="var(--night)" strokeWidth="1.6" />
      </g>
      <g className={styles.legBack} opacity="0.8">
        <rect x="45.5" y="31" width="5.5" height="13" rx="2.75" fill="var(--sun)" stroke="var(--night)" strokeWidth="1.6" />
      </g>
      <g className={styles.legBack}>
        <rect x="16" y="32" width="6" height="13" rx="3" fill="var(--sun)" stroke="var(--night)" strokeWidth="1.6" />
        <rect x="16.5" y="41" width="5" height="3.6" rx="1.8" fill="var(--bg-surface)" />
      </g>
      <g className={styles.legFront}>
        <rect x="40" y="32" width="6" height="13" rx="3" fill="var(--sun)" stroke="var(--night)" strokeWidth="1.6" />
        <rect x="40.5" y="41" width="5" height="3.6" rx="1.8" fill="var(--bg-surface)" />
      </g>
      <g className={styles.bob}>
        <path d={BODY} fill="var(--sun)" stroke="var(--night)" strokeWidth="1.6" strokeLinejoin="round" />
        <ellipse cx="33" cy="33.5" rx="10" ry="4.6" fill="var(--bg-surface)" />
        <path d="M24 21.5 q2 3 0 6 M29 20.6 q2 3 0 6" fill="none" stroke="var(--night)" strokeWidth="1.1" strokeLinecap="round" opacity="0.35" />
        <path d="M40.5 13 L41.6 3.2 L47.2 10.6Z M50.8 10 L56.6 3.4 L57.2 13.2Z" fill="var(--sun)" stroke="var(--night)" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M42.4 10.6 L42.9 6.2 L45.4 9.6Z M52.6 9.6 L55.4 6.4 L55.6 10.8Z" fill="var(--ember-soft)" />
        <path d={HEAD} fill="var(--sun)" stroke="var(--night)" strokeWidth="1.6" strokeLinejoin="round" />
        <ellipse cx="51" cy="23.4" rx="5.6" ry="3.6" fill="var(--bg-surface)" />
        <g className={styles.eyes}>
          <ellipse cx="46.4" cy="18.6" rx="1.7" ry="2.1" fill="var(--night)" />
          <ellipse cx="54" cy="18.6" rx="1.7" ry="2.1" fill="var(--night)" />
          <circle cx="47" cy="17.8" r="0.6" fill="var(--bg-surface)" />
          <circle cx="54.6" cy="17.8" r="0.6" fill="var(--bg-surface)" />
        </g>
        <circle cx="43.6" cy="22.6" r="1.7" fill="var(--ember-soft)" opacity="0.7" />
        <circle cx="57.2" cy="22.4" r="1.7" fill="var(--ember-soft)" opacity="0.7" />
        <path d="M49.4 21.6 h3 l-1.5 1.6z" fill="var(--ember)" />
        <path d="M48.4 24.2 q1.2 1.2 2.5 0 q1.3 1.2 2.5 0" fill="none" stroke="var(--night)" strokeWidth="0.9" strokeLinecap="round" />
        <path d="M57 22.8 l5 -0.8 M57 24.2 l5 0.6 M45 23.4 l-4.6 -0.4" stroke="var(--night)" strokeWidth="0.6" strokeLinecap="round" opacity="0.55" />
      </g>
    </svg>
  )
}

type Phase = 'away' | 'in' | 'walk' | 'out'

export function WalkingCat() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [hearts, setHearts] = useState<number[]>([])
  const [enabled, setEnabled] = useState(false)
  const petUntil = useRef(0)

  // Mount after hydration only, so server HTML never carries the cat.
  useEffect(() => setEnabled(true), [])

  useEffect(() => {
    if (!enabled) return
    const el = rootRef.current
    if (!el) return

    let raf = 0
    let last = performance.now()
    let phase: Phase = 'away'
    let phaseAt = last - AWAY_MS + 1200 // first visit shortly after the page settles
    let s = 0
    let left = 0

    const box = () => {
      const phone = window.innerWidth < 1024
      // When the phone tab bar is showing, its top edge is the floor.
      const bar = document.querySelector<HTMLElement>('[data-tabbar]')
      const floor = bar && bar.offsetHeight > 0 ? bar.offsetHeight : 0
      const vv = window.visualViewport
      const w = vv?.width ?? window.innerWidth
      const h = (vv?.height ?? window.innerHeight) - floor
      return { w, h, speed: phone ? SPEED_PHONE : SPEED_DESKTOP }
    }

    /** Position on the inner perimeter, walking anticlockwise from the bottom left, feet always on the edge. */
    const place = (dist: number) => {
      const { w, h } = box()
      const c = W / 2 + 2
      const seg = [w - 2 * c, h - 2 * c, w - 2 * c, h - 2 * c]
      const total = seg.reduce((a, b) => a + b, 0)
      let d = ((dist % total) + total) % total
      let i = 0
      while (d > seg[i]!) { d -= seg[i]!; i++ }
      let x = 0, y = 0
      if (i === 0) { x = c + d; y = h }
      else if (i === 1) { x = w; y = h - c - d }
      else if (i === 2) { x = w - c - d; y = 0 }
      else { x = 0; y = c + d }
      const blend = Math.min(1, d / CORNER)
      const rot = -90 * (i - 1 + blend)
      return { x, y, rot, total }
    }

    const draw = (opacity: number, scale: number) => {
      const p = place(s)
      el.style.opacity = String(opacity)
      el.style.transform =
        `translate(${(p.x - W / 2).toFixed(1)}px, ${(p.y - H).toFixed(1)}px) rotate(${p.rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const t = now - phaseAt
      const petting = now < petUntil.current
      el.dataset.state = petting ? 'pet' : phase

      if (phase === 'away') {
        el.style.opacity = '0'
        if (t >= AWAY_MS) {
          const { total } = place(0)
          s = Math.random() * total
          left = total * (0.55 + Math.random() * 0.6)
          phase = 'in'
          phaseAt = now
        }
        return
      }
      const { speed } = box()
      if (!petting && phase !== 'out') {
        const step = speed * dt
        s += step
        left -= step
      }
      if (phase === 'in') {
        const k = Math.min(1, t / FADE_MS)
        draw(k, 0.6 + 0.4 * k)
        if (k >= 1) { phase = 'walk'; phaseAt = now }
      } else if (phase === 'walk') {
        draw(1, 1)
        if (left <= 0) { phase = 'out'; phaseAt = now }
      } else {
        const k = Math.min(1, t / FADE_MS)
        draw(1 - k, 1 + 0.25 * k)
        if (k >= 1) { phase = 'away'; phaseAt = now }
      }
    }

    const start = () => {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
    const onVis = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVis)
    start()
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [enabled])

  if (!enabled) return null

  const pet = () => {
    petUntil.current = performance.now() + 1600
    const id = Date.now()
    setHearts((h) => [...h.slice(-3), id])
    window.setTimeout(() => setHearts((h) => h.filter((x) => x !== id)), 1400)
  }

  return (
    <div ref={rootRef} className={styles.cat} aria-hidden="true" onClick={pet}>
      <CatSvg />
      {hearts.map((id) => (
        <svg key={id} className={styles.heart} viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.5 6.6 4.5c2.2 0 3.9 1.3 5.4 3.2 1.5-1.9 3.2-3.2 5.4-3.2 3.6 0 5.7 3.8 4.2 7.3C19.5 16.4 12 21 12 21z" fill="var(--ember)" />
        </svg>
      ))}
    </div>
  )
}

/** Shows the cat unless the student switched it off in Settings. */
export function CatHost() {
  const { catOn } = useStore()
  // A clipped stage: the cat can walk off any edge without widening the page on phones.
  return catOn ? <div className={styles.stage} aria-hidden="true"><WalkingCat /></div> : null
}
