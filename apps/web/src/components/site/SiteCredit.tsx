// Author: Nahid Hasan Rayan (NHR)
import { useTranslations } from 'next-intl'
import s from '@/styles/credit.module.css'

export const OWNER = 'Nahid Hasan Rayan'
export const COPYRIGHT_YEAR = 2026

type Lines = { made: string; copyright: string; independent?: string }
type Look = { tone?: 'light' | 'dark'; compact?: boolean }

/** The lines themselves, for pages outside the localized app (staff, admin). */
export function CreditLines({ made, copyright, independent, tone = 'light', compact = false }: Lines & Look) {
  return (
    <div className={`${s.credit} ${tone === 'dark' ? s.dark : ''} ${compact ? s.compact : ''}`}>
      <p>{made}</p>
      <p>{copyright}</p>
      {!compact && independent && <p className={s.note}>{independent}</p>}
    </div>
  )
}

export const ENGLISH_CREDIT: Lines = {
  made: `Designed and developed by ${OWNER}.`,
  copyright: `© ${COPYRIGHT_YEAR} ${OWNER}. All rights reserved.`,
  independent: 'Payung Siswa is an independent planning aid for international students. It is not an official service of UTM, EMGS or the Immigration Department of Malaysia.',
}

/** Authorship, copyright and the independence note. Shown in every footer. */
export function SiteCredit(look: Look) {
  const t = useTranslations('credit')
  return <CreditLines {...look} made={t('made', { name: OWNER })} copyright={t('copyright', { year: COPYRIGHT_YEAR, name: OWNER })} independent={t('independent')} />
}
