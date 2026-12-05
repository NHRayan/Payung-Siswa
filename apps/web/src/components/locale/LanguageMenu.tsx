// Author: Nahid Hasan Rayan (NHR)
'use client'
// One language picker for public pages. The list opens in its own top layer above every section,
// stays inside the screen on phones, and closes on outside tap or Escape.
import { useEffect, useRef, useState } from 'react'
import { Check, Globe } from 'lucide-react'
import { usePathname } from '@/i18n/navigation'
import s from '@/styles/language.module.css'

export const LANGUAGES: [string, string, string][] = [['en', 'English', 'EN'], ['ms', 'Bahasa Melayu', 'MS'], ['zh-Hans', '中文', '中文'], ['ar', 'العربية', 'ع']]

export function LanguageMenu({ locale, label, tone = 'light' }: { locale: string; label: string; tone?: 'light' | 'dark' }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const pathname = usePathname()
  const current = LANGUAGES.find(([c]) => c === locale) ?? LANGUAGES[0]!

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div ref={root} className={`${s.menu} ${tone === 'dark' ? s.dark : ''}`}>
      <button type="button" className={s.trigger} aria-expanded={open} aria-haspopup="true" aria-label={`${label}: ${current[1]}`} onClick={() => setOpen((v) => !v)}>
        <Globe size={16} strokeWidth={1.75} aria-hidden="true" />
        <span>{current[2]}</span>
      </button>
      {open && (
        <ul className={s.list} aria-label={label}>
          {LANGUAGES.map(([code, name]) => (
            <li key={code}>
              <a href={`/${code}${pathname === '/' ? '' : pathname}`} lang={code} dir={code === 'ar' ? 'rtl' : 'ltr'}
                aria-current={code === locale ? 'true' : undefined} className={s.item}>
                <span>{name}</span>
                {code === locale && <Check size={16} aria-hidden="true" />}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
