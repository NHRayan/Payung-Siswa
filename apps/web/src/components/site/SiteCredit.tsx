// Author: Nahid Hasan Rayan (NHR)
import { useTranslations } from 'next-intl'
import s from '@/styles/credit.module.css'

export const OWNER = 'Nahid Hasan Rayan'
export const COPYRIGHT_YEAR = 2026

/** Authorship, copyright and the independence note. Shown in every footer. */
export function SiteCredit({ tone = 'light', compact = false }: { tone?: 'light' | 'dark'; compact?: boolean }) {
  const t = useTranslations('credit')
  return (
    <div className={`${s.credit} ${tone === 'dark' ? s.dark : ''} ${compact ? s.compact : ''}`}>
      <p>{t('made', { name: OWNER })}</p>
      <p>{t('copyright', { year: COPYRIGHT_YEAR, name: OWNER })}</p>
      {!compact && <p className={s.note}>{t('independent')}</p>}
    </div>
  )
}
