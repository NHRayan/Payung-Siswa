// Author: Nahid Hasan Rayan (NHR)
'use client'
// ASCII sky: the weather over Kuala Lumpur drawn as characters, with the canopy arc holding it off.
// Rain and drizzle stop at the arc; thunder adds lightning; wind streaks sideways; sun turns slow
// rays and heat shimmer; clouds drift; clear nights twinkle. The canopy follows the pointer.
// One canvas, paused off-screen and in background tabs, a still frame for reduced motion.
import { useEffect, useRef } from 'react'
import type { Scene } from '@/lib/weather-scene'

export const SCENE_EVENT = 'payung:scene'
const CELL = 16

type P = { x: number; y: number; v: number; g: string; a: number; p: number }

interface Mode {
  density: number
  glyphs: string[]
  spawn: (p: P, w: number, h: number, top: boolean) => void
  step: (p: P, t: number, w: number, h: number) => void
  /** Leaves the screen or should respawn. */
  done: (p: P, w: number, h: number) => boolean
  /** Particles hide under the canopy (falling weather). */
  sheltered: boolean
  color: 'drizzle' | 'rain' | 'sun' | 'on-night'
}

const pick = (g: string[]) => g[Math.floor(Math.random() * g.length)]!

const fall = (speed: number, slant: number, glyphs: string[], density: number): Mode => ({
  density, glyphs, sheltered: true, color: 'drizzle',
  spawn: (p, w, h, top) => { p.x = Math.random() * (w + h * slant) - h * 0.1; p.y = top ? -Math.random() * h * 0.5 : Math.random() * h; p.v = speed * (0.6 + Math.random()); p.g = pick(glyphs); p.a = 0.18 + Math.random() * 0.5 },
  step: (p) => { p.y += p.v; p.x -= p.v * slant },
  done: (p, _w, h) => p.y > h || p.x < -CELL,
})

const MODES: Record<Scene, Mode> = {
  rain: fall(2.4, 0.33, ['/', '/', '/', '|', ':', '.', '`'], 2.2),
  drizzle: fall(1.1, 0.18, ['.', '·', ':', '`', ','], 4.2),
  thunder: fall(4.2, 0.55, ['/', '/', '/', '/', '|', '\\'], 1.5),
  wind: {
    density: 4.5, glyphs: ['—', '-', '~', '=', '-', '·'], sheltered: false, color: 'on-night',
    spawn: (p, w, h, top) => { p.x = top ? -Math.random() * w * 0.3 : Math.random() * w; p.y = Math.random() * h; p.v = 3 + Math.random() * 5; p.g = pick(MODES.wind.glyphs); p.a = 0.22 + Math.random() * 0.45; p.p = Math.random() * 6.28 },
    step: (p, t) => { p.x += p.v; p.y += Math.sin(t / 380 + p.p) * 0.6 },
    done: (p, w) => p.x > w + CELL,
  },
  sun: {
    density: 7, glyphs: ['~', '·', '-', '~'], sheltered: false, color: 'sun',
    spawn: (p, w, h, top) => { p.x = Math.random() * w; p.y = top ? h + Math.random() * 40 : h * (0.45 + Math.random() * 0.55); p.v = 0.25 + Math.random() * 0.4; p.g = pick(MODES.sun.glyphs); p.a = 0.08 + Math.random() * 0.22; p.p = Math.random() * 6.28 },
    step: (p, t) => { p.y -= p.v; p.x += Math.sin(t / 500 + p.p) * 0.5 },
    done: (p, _w, h) => p.y < h * 0.35,
  },
  hot: {
    density: 4, glyphs: ['~', '~', '≈', '·'], sheltered: false, color: 'sun',
    spawn: (p, w, h, top) => { p.x = Math.random() * w; p.y = top ? h + Math.random() * 40 : h * (0.3 + Math.random() * 0.7); p.v = 0.4 + Math.random() * 0.6; p.g = pick(MODES.hot.glyphs); p.a = 0.12 + Math.random() * 0.3; p.p = Math.random() * 6.28 },
    step: (p, t) => { p.y -= p.v; p.x += Math.sin(t / 300 + p.p) * 0.9 },
    done: (p, _w, h) => p.y < h * 0.2,
  },
  cloud: {
    density: 4, glyphs: ['░', '·', '░', '▒', '·'], sheltered: false, color: 'drizzle',
    spawn: (p, w, h, top) => {
      // Clouds are clusters: each particle orbits one of a few slow-moving centres.
      const band = Math.floor(Math.random() * 4)
      p.p = band
      p.x = top ? -Math.random() * w * 0.4 : Math.random() * w
      p.y = h * (0.12 + band * 0.13) + (Math.random() - 0.5) * h * 0.09
      p.v = 0.18 + band * 0.07
      p.g = pick(MODES.cloud.glyphs); p.a = 0.14 + Math.random() * 0.3
    },
    step: (p) => { p.x += p.v },
    done: (p, w) => p.x > w + CELL,
  },
  night: {
    density: 26, glyphs: ['·', '·', '·', '+', '*', '.'], sheltered: false, color: 'on-night',
    spawn: (p, w, h) => { p.x = Math.random() * w; p.y = Math.random() * h * 0.62; p.v = 0; p.g = pick(MODES.night.glyphs); p.a = 0.2 + Math.random() * 0.6; p.p = Math.random() * 6.28 },
    step: () => {},
    done: () => false,
  },
}

export function AsciiMonsoon({ className = '', scene: initial = 'rain' }: { className?: string; scene?: Scene }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const css = getComputedStyle(document.documentElement)
    const colors = {
      drizzle: css.getPropertyValue('--drizzle').trim() || 'white',
      rain: css.getPropertyValue('--rain').trim() || 'white',
      sun: css.getPropertyValue('--sun').trim() || 'white',
      'on-night': css.getPropertyValue('--on-night').trim() || 'white',
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let scene: Scene = initial
    let mode = MODES[scene]
    let w = 0, h = 0, cx = 0, cy = 0, r = 0, raf = 0, visible = true, home = 0, target = 0
    let parts: P[] = []
    let flash = 0, nextFlash = 0, bolt: [number, number][] = []

    const under = (x: number, y: number) => (x - cx) ** 2 + (y - cy) ** 2 < r * r

    function populate() {
      const count = Math.round((w * h) / (CELL * CELL * mode.density))
      parts = Array.from({ length: count }, () => { const p = { x: 0, y: 0, v: 0, g: '.', a: 0, p: 0 }; mode.spawn(p, w, h, false); return p })
    }

    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas!.clientWidth; h = canvas!.clientHeight
      canvas!.width = Math.round(w * dpr); canvas!.height = Math.round(h * dpr)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx!.font = `500 ${CELL - 3}px ui-monospace, "Geist Mono", monospace`
      // Wide screens: a broad arc whose top sits at 58 percent. Phones: a tighter arc below the call to action.
      const narrow = w < 700
      r = narrow ? w * 1.05 : Math.max(w, h) * 0.62
      home = w * (w > 900 ? 0.66 : 0.5)
      cx = target = home
      cy = h * (narrow ? 0.76 : 0.58) + r
      populate()
    }

    function strike(t: number) {
      // A jagged bolt from the top towards the canopy, then a flash that fades.
      let x = w * (0.15 + Math.random() * 0.7), y = 0
      bolt = [[x, y]]
      while (y < h * 0.5) { y += 18 + Math.random() * 26; x += (Math.random() - 0.5) * 60; bolt.push([x, y]) }
      flash = 1
      nextFlash = t + 3500 + Math.random() * 6000
    }

    function drawSun(t: number) {
      const sx = w * (w > 900 ? 0.82 : 0.78), sy = h * 0.2, rad = Math.min(w, h) * 0.07
      ctx!.fillStyle = colors.sun
      const spin = reduce ? 0 : t / 9000
      for (let k = 0; k < 24; k++) {
        const ang = spin + (k / 24) * Math.PI * 2
        for (let d = rad * 1.5; d < rad * (scene === 'hot' ? 4.2 : 3.2); d += CELL * 0.9) {
          ctx!.globalAlpha = (k % 2 ? 0.16 : 0.34) * (1 - (d - rad) / (rad * 4))
          ctx!.fillText(k % 2 ? '·' : '-', sx + Math.cos(ang) * d, sy + Math.sin(ang) * d)
        }
      }
      for (let yy = -rad; yy <= rad; yy += CELL * 0.7) {
        for (let xx = -rad; xx <= rad; xx += CELL * 0.6) {
          if (xx * xx + yy * yy <= rad * rad) { ctx!.globalAlpha = 0.7; ctx!.fillText(scene === 'hot' ? '#' : 'o', sx + xx, sy + yy) }
        }
      }
    }

    function frame(t: number) {
      if (scene === 'wind' && !reduce) target = home + Math.sin(t / 900) * w * 0.04
      cx += (target - cx) * 0.06
      ctx!.clearRect(0, 0, w, h)
      if (scene === 'sun' || scene === 'hot') drawSun(t)
      ctx!.fillStyle = colors[mode.color]
      for (const p of parts) {
        if (!reduce) mode.step(p, t, w, h)
        if (mode.done(p, w, h) || (mode.sheltered && under(p.x, p.y))) { if (reduce) continue; mode.spawn(p, w, h, true); continue }
        ctx!.globalAlpha = scene === 'night' && !reduce ? p.a * (0.55 + 0.45 * Math.sin(t / 700 + p.p)) : p.a
        ctx!.fillText(p.g, Math.round(p.x / 2) * 2, Math.round(p.y))
      }
      if (scene === 'thunder' && !reduce) {
        if (t > nextFlash) strike(t)
        if (flash > 0.02) {
          ctx!.globalAlpha = flash * 0.22
          ctx!.fillStyle = colors['on-night']
          ctx!.fillRect(0, 0, w, h)
          ctx!.globalAlpha = Math.min(1, flash * 1.4)
          ctx!.strokeStyle = colors.sun
          ctx!.lineWidth = 2
          ctx!.beginPath()
          bolt.forEach(([x, y], i) => (i ? ctx!.lineTo(x, y) : ctx!.moveTo(x, y)))
          ctx!.stroke()
          flash *= 0.9
        }
      }
      // The canopy, drawn in dots so it reads as part of the same character grid.
      ctx!.fillStyle = colors.rain
      ctx!.globalAlpha = scene === 'thunder' && flash > 0.3 ? 1 : 0.9
      const stepA = CELL / r
      for (let a = Math.PI * 1.02; a < Math.PI * 1.98; a += stepA) {
        const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a)
        if (x > -CELL && x < w + CELL && y > -CELL && y < h) ctx!.fillText('·', x, y)
      }
      ctx!.globalAlpha = 1
      if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(frame)
    }

    const host = canvas.parentElement
    const onMove = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); target = Math.min(w * 0.85, Math.max(w * 0.15, e.clientX - b.left)) }
    const onLeave = () => { target = home }
    if (!reduce) { host?.addEventListener('pointermove', onMove); host?.addEventListener('pointerleave', onLeave) }
    const restart = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame) }
    const onScene = (e: Event) => {
      const next = (e as CustomEvent<Scene>).detail
      if (!next || !(next in MODES) || next === scene) return
      scene = next; mode = MODES[next]; flash = 0; nextFlash = 0
      populate(); restart()
    }
    size(); frame(performance.now())
    const ro = new ResizeObserver(() => { size(); restart() })
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => { visible = Boolean(e?.isIntersecting); if (visible) restart() })
    io.observe(canvas)
    const onVis = () => { if (!document.hidden) restart() }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener(SCENE_EVENT, onScene)
    return () => {
      host?.removeEventListener('pointermove', onMove); host?.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect()
      document.removeEventListener('visibilitychange', onVis); window.removeEventListener(SCENE_EVENT, onScene)
    }
  }, [initial])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
