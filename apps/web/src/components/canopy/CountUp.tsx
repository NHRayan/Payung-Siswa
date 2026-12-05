// Author: Nahid Hasan Rayan (NHR)
'use client'
// A number that counts up to its value once, fast then settling. Reduced motion shows it at once.
import { useEffect, useState } from 'react'

export function CountUp({ to, ms = 900 }: { to: number; ms?: number }) {
  const [n, setN] = useState(to)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || to <= 0) { setN(to); return }
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / ms)
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    setN(0)
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return <>{n}</>
}
