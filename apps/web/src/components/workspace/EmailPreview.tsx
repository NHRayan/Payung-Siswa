// Author: Nahid Hasan Rayan (NHR)
'use client'
// In-app preview of the roadmap summary email, built from the same dates the sender uses.
import { useTranslations, useLocale } from 'next-intl'
import type { RenewalDates } from '@payung/engine'
import { RainCanopy } from '@/components/canopy/Canopy'
import { dayLabel } from '@/lib/format'
import styles from '@/styles/email-preview.module.css'

export function EmailPreview({ dates, name, email }: { dates: RenewalDates; name: string | null; email: string | null }) {
  const t = useTranslations('roadmap.preview')
  const locale = useLocale()
  const day = (s: string, year = false) => dayLabel(s, locale, { year })
  const rows: [string, string, boolean][] = [
    [day(dates.start), t('start'), false],
    [day(dates.target), t('target'), false],
    [day(dates.lastDay), t('lastDay'), true],
    [day(dates.expiry, true), t('expiry'), false],
  ]
  return (
    <article className={styles.mail}>
      <dl className={styles.meta}>
        <div><dt>{t('to')}</dt><dd dir="ltr">{email ?? t('yourEmail')}</dd></div>
        <div><dt>{t('subject')}</dt><dd>{t('subjectLine', { date: day(dates.start) })}</dd></div>
      </dl>
      <header className={styles.head}>
        <RainCanopy variant="card" />
        <span className={styles.brand}>Payung Siswa</span>
        <p className={styles.headline}>{name ? t('hiNamed', { name }) : t('hi')} <em>{t('plan')}</em></p>
      </header>
      <div className={styles.body}>
        <p>{t('intro', { expiry: day(dates.expiry, true), start: day(dates.start) })}</p>
        <table className={styles.table}>
          <tbody>
            {rows.map(([d, label, warn]) => (
              <tr key={label}><td className={styles.d}>{d}</td><td className={warn ? styles.warn : undefined}>{label}</td></tr>
            ))}
          </tbody>
        </table>
        <p>{t('costs', { date: day(dates.lastDay) })}</p>
        <p>{t('where')}</p>
        <span className={styles.button}>{t('open')}</span>
        <p className={styles.small}>{t('reminder', { date: day(dates.reminder) })}</p>
      </div>
      <footer className={styles.foot}>{t('footer')}</footer>
    </article>
  )
}
