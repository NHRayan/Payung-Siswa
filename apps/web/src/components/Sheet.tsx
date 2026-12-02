// Author: Nahid Hasan Rayan (NHR)
'use client'
// Bottom sheet on phone, right drawer on desktop, centered dialog for confirms.
// Focus trap in, focus returns to opener on close. Esc closes.
import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'

export function Sheet({
  open, onClose, title, children, variant = 'phone',
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  variant?: 'phone' | 'drawer' | 'center'
}) {
  const t = useTranslations('common')
  const ref = useRef<HTMLDivElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    openerRef.current = document.activeElement as HTMLElement | null
    const node = ref.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusables = () =>
      Array.from(node?.querySelectorAll<HTMLElement>('button, a[href], input, textarea, select, [tabindex]:not([tabindex="-1"])') ?? []).filter((el) => !el.hasAttribute('disabled'))

    const focusFirst = () => {
      const els = focusables()
      if (els.length) els[els.length > 1 ? 1 : 0]?.focus()
    }
    const raf = requestAnimationFrame(focusFirst)

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      } else if (e.key === 'Tab') {
        const els = focusables()
        if (!els.length) return
        const first = els[0]
        const last = els[els.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = previousOverflow
      openerRef.current?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`sheet ${variant === 'phone' ? 'sheet-phone' : variant === 'drawer' ? 'sheet-drawer' : 'sheet-center'}`}
      >
        {variant === 'phone' && <div className="sheet-grab" aria-hidden="true" />}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '12px 16px', borderBottom: '1px solid var(--otl-subtle)' }}>
          <h2 className="t-h3">{title}</h2>
          <button className="btn btn-ghost" onClick={onClose} aria-label={t('close')} style={{ padding: 8 }}>
            <X size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
        <div style={{ padding: 16, overflowY: 'auto' }}>{children}</div>
      </div>
    </>
  )
}
