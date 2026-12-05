// Author: Nahid Hasan Rayan (NHR)
'use client'
// Terms and privacy open in place, so they work inside email apps and in-app browsers that block new tabs.
import { useTranslations } from 'next-intl'
import { Sheet } from '@/components/Sheet'
import s from '@/styles/p3.module.css'

type Section = { h: string; p: string[] }

export function LegalSheet({ kind, onClose }: { kind: 'terms' | 'privacy' | null; onClose: () => void }) {
  const t = useTranslations('legal2')
  const sections = kind ? (t.raw(kind) as Section[]) : []
  return (
    <Sheet open={kind !== null} onClose={onClose} title={kind === 'privacy' ? t('privacyTitle') : t('termsTitle')} variant="center">
      <div className={s.sheetProse}>
        <p className={s.sheetDate}>{t('effective')}</p>
        {sections.map((sec, i) => (
          <section key={sec.h}>
            <h3>{i + 1}. {sec.h}</h3>
            {sec.p.map((p) => <p key={p}>{p}</p>)}
          </section>
        ))}
      </div>
    </Sheet>
  )
}
