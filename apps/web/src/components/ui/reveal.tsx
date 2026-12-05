// Author: Nahid Hasan Rayan (NHR)
'use client'
// Reveal: marks children with data-reveal and lets them arrive once when they enter the screen.
// Server markup is fully visible; only a browser with JavaScript hides and then reveals.
import { useEffect, useRef, type ReactNode, type CSSProperties } from 'react'

export function Reveal({ children, delay = 0, className, as: Tag = 'div' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'li' | 'section' }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return
    el.dataset.reveal = 'out'
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { el.dataset.reveal = 'in'; io.disconnect() } }, { rootMargin: '0px 0px -8% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <Tag ref={ref as never} className={className} style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}>{children}</Tag>
}
