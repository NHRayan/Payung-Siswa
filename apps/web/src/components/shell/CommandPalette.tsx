// Author: Nahid Hasan Rayan (NHR)
'use client'
// Command palette (Ctrl K, Cmd K or "/"): jump anywhere or start any action by typing. Anything that does
// not match becomes a question for Ask NHR, so the box is never a dead end.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Search, CornerDownLeft, MessageCircle } from 'lucide-react'
import { useRouter } from '@/i18n/navigation'
import { useNhr } from '@/components/NhrSheet'
import s from '@/styles/palette.module.css'

const ENTRIES = [
  ['home', '/home'], ['journey', '/plan'], ['ready', '/plan/ready'], ['requests', '/requests'], ['newRequest', '/requests/new'],
  ['letter', '/requests/new/letter'], ['documents', '/documents'], ['addDocument', '/welcome/documents'], ['scan', '/documents/scan'],
  ['offices', '/offices'], ['academic', '/academic'], ['medical', '/medical'], ['careNow', '/medical/now'], ['settings', '/me/settings'],
  ['password', '/me/password'], ['feedback', '/feedback'], ['terms', '/terms'], ['privacy', '/privacy'],
] as const

const norm = (v: string) => v.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N} ]/gu, '')

export function usePaletteShortcut(open: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName))
      if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); open() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('palette')
  const router = useRouter()
  const { open: openNhr } = useNhr()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  const results = useMemo(() => {
    const words = norm(q).split(' ').filter(Boolean)
    return ENTRIES.map(([key, href]) => ({ key, href, label: t(`items.${key}.label`), hint: t(`items.${key}.hint`) }))
      .filter((e) => words.every((w) => norm(`${e.label} ${e.hint}`).includes(w)))
  }, [q, t])
  const total = results.length + (q.trim() ? 1 : 0)

  useEffect(() => { if (open) { setQ(''); setActive(0); requestAnimationFrame(() => input.current?.focus()) } }, [open])
  useEffect(() => setActive(0), [q])
  if (!open) return null

  function choose(i: number) {
    onClose()
    const r = results[i]
    if (r) router.push(r.href)
    else if (q.trim()) openNhr(null, q.trim())
  }

  return (
    <div className={s.backdrop} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={s.panel} role="dialog" aria-modal="true" aria-label={t('label')}>
        <div className={s.inputRow}>
          <Search size={18} aria-hidden="true" />
          <input ref={input} className={s.input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('placeholder')}
            role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={`pal-${active}`}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(total - 1, a + 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
              else if (e.key === 'Enter') { e.preventDefault(); choose(active) }
            }} />
          <kbd className={s.kbd}>Esc</kbd>
        </div>
        <ul id="palette-list" role="listbox" className={s.list}>
          {results.map((r, i) => (
            <li key={r.key} id={`pal-${i}`} role="option" aria-selected={i === active} className={s.item}
              onPointerEnter={() => setActive(i)} onClick={() => choose(i)}>
              <span className={s.label}>{r.label}</span><span className={s.hint}>{r.hint}</span>
              {i === active && <CornerDownLeft size={14} aria-hidden="true" className={s.enter} />}
            </li>
          ))}
          {q.trim() && (
            <li id={`pal-${results.length}`} role="option" aria-selected={active === results.length} className={`${s.item} ${s.ask}`}
              onPointerEnter={() => setActive(results.length)} onClick={() => choose(results.length)}>
              <MessageCircle size={16} aria-hidden="true" /><span className={s.label}>{t('ask', { q: q.trim() })}</span>
            </li>
          )}
          {!q.trim() && results.length === 0 && <li className={s.empty}>{t('empty')}</li>}
        </ul>
        <p className={s.foot}>{t('foot')}</p>
      </div>
    </div>
  )
}
