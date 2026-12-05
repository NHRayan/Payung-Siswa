// Author: Nahid Hasan Rayan (NHR)
'use client'
// No-account date check. Runs the engine in the browser; nothing is saved or sent.
import { useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowRight } from 'lucide-react'
import { renewalDates, isValidDay, type RenewalDates } from '@payung/engine'
import { Link } from '@/i18n/navigation'
import { dayLabel } from '@/lib/format'
import styles from '@/styles/landing.module.css'

export function DateCheck({ locale }: { locale: string }) {
  const t = useTranslations('site')
  const [value, setValue] = useState('')
  const [dates, setDates] = useState<RenewalDates | null>(null)
  const [error, setError] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!isValidDay(value)) {
      setError(true)
      setDates(null)
      return
    }
    setError(false)
    setDates(renewalDates(value))
  }

  return (
    <div className={styles.checkCard}>
      <form className={styles.checkForm} onSubmit={submit} noValidate>
        <label className={styles.checkLabel} htmlFor="expiry">
          <span id="check-title" className={styles.checkTitle}>{t('check.title')}</span>
        </label>
        <div className={styles.checkRow}>
          <input
            id="expiry"
            type="date"
            className={styles.checkInput}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={error}
            aria-describedby={error ? 'expiry-error' : 'expiry-note'}
          />
          <button type="submit" className={styles.checkButton}>{t('check.show')}</button>
        </div>
        {error && <p id="expiry-error" className={styles.checkError} role="alert">{t('check.invalid')}</p>}
      </form>

      <div aria-live="polite">
        {dates && (
          <dl className={styles.checkResults}>
            <div className={styles.resStart}>
              <dt>{t('dates.start')}</dt>
              <dd>{dayLabel(dates.start, locale, { year: true })}</dd>
            </div>
            <div className={styles.resPlain}>
              <dt>{t('dates.target')}</dt>
              <dd>{dayLabel(dates.target, locale, { year: true })}</dd>
            </div>
            <div className={styles.resWarn}>
              <dt>{t('dates.lastDay')}</dt>
              <dd>{dayLabel(dates.lastDay, locale, { year: true })}</dd>
            </div>
            <div className={styles.resCta}>
              <p>{t('check.next')}</p>
              <Link href="/sign-in">
                {t('cta')}
                <ArrowRight size={16} strokeWidth={2} aria-hidden="true" className={styles.flip} />
              </Link>
            </div>
          </dl>
        )}
      </div>
      <p id="expiry-note" className={styles.checkNote}>{t('check.note')}</p>
    </div>
  )
}
