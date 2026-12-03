// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useMemo } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { useStore } from '@/lib/repoBridge'
import { useToday } from '@/lib/useToday'
import { longDate, obligationDays } from '@/lib/format'
import styles from '@/styles/portal.module.css'

export function HomeScreen() {
  const t = useTranslations('portal.home')
  const td = useTranslations('portal.documents')
  const locale = useLocale()
  const today = useToday()
  const store = useStore()
  const next = useMemo(
    () => [...store.obligations].sort((a, b) => a.expiry.localeCompare(b.expiry))[0] ?? null,
    [store.obligations],
  )
  const days = next ? obligationDays(next.expiry, today) : 0

  return (
    <div className="content">
      <header className={styles.pageIntro}>
        <p className="t-kicker">Payung Siswa</p>
        <h1 className="t-h1">{t('title')}</h1>
        <p className="t-body txt-secondary">{t('intro')}</p>
      </header>

      <section className={`card ${styles.dataCard}`} aria-live="polite">
        <p className="t-kicker">{t('nextDate')}</p>
        {next ? (
          <>
            <p className="t-h2">{longDate(next.expiry, locale)}</p>
            <p className="t-small txt-secondary">
              {days === 0 ? td('expiresToday') : days > 0 ? td('daysLeft', { days }) : td('pastDue', { days: Math.abs(days) })}
            </p>
            <p className="t-caption txt-muted">{t('sourceNote')}</p>
          </>
        ) : (
          <>
            <p className="t-h3">{t('noDates')}</p>
            <Link href="/check" className="btn btn-primary">{t('addDate')}</Link>
          </>
        )}
      </section>

      <section className={styles.featureSection} style={{ marginTop: 18 }}>
        <h2 className="t-h3">{t('quickActions')}</h2>
        <div className={styles.portalGrid}>
          <Link href="/check" className={`card ${styles.portalCard}`}>
            <span className="t-h3">{t('check')}</span>
            <span className="t-small txt-secondary">{t('checkBody')}</span>
          </Link>
          <Link href="/plan" className={`card ${styles.portalCard}`}>
            <span className="t-h3">{t('plan')}</span>
            <span className="t-small txt-secondary">{t('planBody')}</span>
          </Link>
          <Link href="/documents" className={`card ${styles.portalCard}`}>
            <span className="t-h3">{t('documents')}</span>
            <span className="t-small txt-secondary">{t('documentsBody')}</span>
          </Link>
          <Link href="/appointments" className={`card ${styles.portalCard}`}>
            <span className="t-h3">{t('appointments')}</span>
            <span className="t-small txt-secondary">{t('appointmentsBody')}</span>
          </Link>
        </div>
      </section>
    </div>
  )
}