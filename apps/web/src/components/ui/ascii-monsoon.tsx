// Author: Nahid Hasan Rayan (NHR)
'use client'
// ASCII monsoon: rain falls as characters and stops at the canopy arc. Under the arc it is calm.
// The canopy follows the pointer. Drawn on one canvas, paused off-screen and in background tabs, a still frame for reduced motion.
import { useEffect, useRef } from 'react'

const GLYPHS = ['/', '/', '/', '|', ':', '.', '`']
const CELL = 16

type Drop = { x: number; y: number; v: number; g: string; a: number }

export function AsciiMonsoon({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const css = getComputedStyle(document.documentElement)
    const rain = css.getPropertyValue('--drizzle').trim() || 'white'
    const soft = css.getPropertyValue('--rain').trim() || 'white'
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0, h = 0, cx = 0, cy = 0, r = 0, raf = 0, visible = true, home = 0, target = 0
    let drops: Drop[] = []

    const under = (x: number, y: number) => (x - cx) ** 2 + (y - cy) ** 2 < r * r
    const spawn = (d: Drop, top: boolean) => {
      d.x = Math.random() * (w + h * 0.35) - h * 0.1
      d.y = top ? -Math.random() * h * 0.5 : Math.random() * h
      d.v = 1.2 + Math.random() * 2.4
      d.g = GLYPHS[Math.floor(Math.random() * GLYPHS.length)]!
      d.a = 0.18 + Math.random() * 0.5
    }

    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas!.clientWidth; h = canvas!.clientHeight
      canvas!.width = Math.round(w * dpr); canvas!.height = Math.round(h * dpr)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx!.font = `500 ${CELL - 3}px ui-monospace, "Geist Mono", monospace`
      // The canopy: a wide arc whose top sits at about 58 percent of the height.
      r = Math.max(w, h) * 0.62
      home = w * (w > 900 ? 0.66 : 0.5)
      cx = target = home
      cy = h * 0.58 + r
      const count = Math.round((w * h) / (CELL * CELL * 2.2))
      drops = Array.from({ length: count }, () => { const d = { x: 0, y: 0, v: 0, g: '/', a: 0 }; spawn(d, false); return d })
    }

    function frame() {
      cx += (target - cx) * 0.06
      ctx!.clearRect(0, 0, w, h)
      ctx!.fillStyle = rain
      for (const d of drops) {
        if (!reduce) { d.y += d.v; d.x -= d.v * 0.33 }
        if (d.y > h || d.x < -CELL || under(d.x, d.y)) { if (reduce) continue; spawn(d, true); continue }
        ctx!.globalAlpha = d.a
        ctx!.fillText(d.g, Math.round(d.x / 2) * 2, Math.round(d.y))
      }
      // The arc itself, drawn in dots so it reads as part of the same character grid.
      ctx!.fillStyle = soft
      ctx!.globalAlpha = 0.9
      const step = CELL / r
      for (let t = Math.PI * 1.02; t < Math.PI * 1.98; t += step) {
        const x = cx + r * Math.cos(t), y = cy + r * Math.sin(t)
        if (x > -CELL && x < w + CELL && y > -CELL && y < h) ctx!.fillText('·', x, y)
      }
      ctx!.globalAlpha = 1
      if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(frame)
    }

    // Hold the umbrella: the canopy drifts towards the pointer, then settles home when it leaves.
    const host = canvas.parentElement
    const onMove = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); target = Math.min(w * 0.85, Math.max(w * 0.15, e.clientX - b.left)) }
    const onLeave = () => { target = home }
    if (!reduce) { host?.addEventListener('pointermove', onMove); host?.addEventListener('pointerleave', onLeave) }
    const restart = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame) }
    size(); frame()
    const ro = new ResizeObserver(() => { size(); restart() })
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => { visible = Boolean(e?.isIntersecting); if (visible) restart() })
    io.observe(canvas)
    const onVis = () => { if (!document.hidden) restart() }
    document.addEventListener('visibilitychange', onVis)
    return () => { host?.removeEventListener('pointermove', onMove); host?.removeEventListener('pointerleave', onLeave); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis) }
  }, [])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
