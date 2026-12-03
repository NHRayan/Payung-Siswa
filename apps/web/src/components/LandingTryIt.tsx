// Author: Nahid Hasan Rayan (NHR)
'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { Link } from '@/i18n/navigation'
import styles from '@/styles/landing-v4.module.css'

const DAY_MS = 86_400_000
const RADIUS = 52
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function utcDay(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const stamp = Date.UTC(year, month - 1, day)
  const check = new Date(stamp)
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null
  return stamp
}

export default function LandingTryIt() {
  const t = useTranslations('landingV4.tryIt')
  const locale = useLocale()
  const [date, setDate] = useState('')
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const target = date ? utcDay(date) : null
  const days = target === null ? null : Math.round((target - today) / DAY_MS)
  const progress = days === null ? 0 : Math.min(1, Math.max(0, days / 365))

  let formattedDate = ''
  if (target !== null) {
    const [year, month, day] = date.split('-').map(Number)
    formattedDate = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' })
      .format(new Date(year, month - 1, day))
  }

  const status = days === null
    ? t('empty')
    : days < 0
      ? t('expiredBy', { days: Math.abs(days) })
      : days === 0
        ? t('expiresToday')
        : t('daysLeft', { days })

  return (
    <div className={styles.tryCard}>
      <div className={styles.tryField}>
        <label htmlFor="landing-pass-expiry">{t('dateLabel')}</label>
        <input
          id="landing-pass-expiry"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          dir="ltr"
        />
      </div>
      <div className={styles.ring} role="status" aria-live="polite">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle className={styles.ringTrack} cx="60" cy="60" r={RADIUS} />
          <circle
            className={styles.ringValue}
            cx="60"
            cy="60"
            r={RADIUS}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
          />
        </svg>
        <div className={styles.ringText}>
          <strong>{status}</strong>
          {formattedDate && <span>{formattedDate}</span>}
        </div>
      </div>
      <p className={styles.tryNote}>{t('note')}</p>
      {days !== null && (
        <Link href="/check" className={`${styles.button} ${styles.tryButton}`}>
          {t('continue')}
        </Link>
      )}
    </div>
  )
}
