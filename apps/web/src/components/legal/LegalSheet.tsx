// Author: Nahid Hasan Rayan (NHR)
'use client'
// The Terms of Use and Privacy Notice. They appear only where an account is created or signed in
// to, and open in place so they work inside email apps and in-app browsers that block new tabs.
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Sheet } from '@/components/Sheet'
import s from '@/styles/legal.module.css'

type Kind = 'terms' | 'privacy'
type Section = { h: string; p: string[] }

export function LegalSheet({ kind, onClose }: { kind: Kind | null; onClose: () => void }) {
  const t = useTranslations('legal2')
  const [tab, setTab] = useState<Kind>(kind ?? 'terms')
  useEffect(() => { if (kind) setTab(kind) }, [kind])
  const sections = t.raw(tab) as Section[]
  const short = t.raw(tab === 'terms' ? 'termsShort' : 'privacyShort') as string[]
  return (
    <Sheet open={kind !== null} onClose={onClose} title={tab === 'privacy' ? t('privacyTitle') : t('termsTitle')} variant="center">
      <div className={s.tabs} role="tablist" aria-label={t('termsTitle')}>
        {(['terms', 'privacy'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={s.tab} onClick={() => setTab(k)}>
            {k === 'terms' ? t('termsTitle') : t('privacyTitle')}
          </button>
        ))}
      </div>
      <div className={s.prose} role="tabpanel" key={tab}>
        <p className={s.date}>{t('effective')}</p>
        <div className={s.short}>
          <p className={s.shortTitle}>{t('shortTitle')}</p>
          <ul>{short.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        {sections.map((sec, i) => (
          <section key={sec.h}>
            <h3><span className={s.num}>{String(i + 1).padStart(2, '0')}</span>{sec.h}</h3>
            {sec.p.map((p) => <p key={p}>{p}</p>)}
          </section>
        ))}
        <p className={s.end}>© 2026 Nahid Hasan Rayan. All rights reserved.</p>
      </div>
    </Sheet>
  )
}
