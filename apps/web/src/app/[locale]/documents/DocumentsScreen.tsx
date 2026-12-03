// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useState, type FormEvent } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { isValidDay } from '@payung/engine'
import type { ObligationType } from '@payung/contract'
import { useStore, addObligation, removeObligation } from '@/lib/repoBridge'
import { useToday } from '@/lib/useToday'
import { longDate, obligationDays } from '@/lib/format'
import styles from '@/styles/portal.module.css'

const TYPES: ObligationType[] = ['student_pass', 'passport', 'insurance', 'ikad']

export function DocumentsScreen() {
  const t = useTranslations('portal.documents')
  const tc = useTranslations('check')
  const locale = useLocale()
  const today = useToday()
  const store = useStore()
  const [type, setType] = useState<ObligationType>('student_pass')
  const [expiry, setExpiry] = useState('')
  const [error, setError] = useState(false)

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isValidDay(expiry)) {
      setError(true)
      return
    }
    addObligation({ type, expiry })
    setExpiry('')
    setError(false)
  }

  const obligations = [...store.obligations].sort((a, b) => a.expiry.localeCompare(b.expiry))

  return (
    <div className="content">
      <header className={styles.pageIntro}>
        <Link href="/home" className="btn btn-link">{t('backToWorkspace')}</Link>
        <h1 className="t-h1">{t('title')}</h1>
        <p className="t-body txt-secondary">{t('intro')}</p>
      </header>

      <div className={styles.notePanel}>
        <strong className="t-small">{t('localNoticeTitle')}</strong>
        <p className="t-small">{t('localNoticeBody')}</p>
      </div>

      <section className={styles.requestList} style={{ marginTop: 16 }} aria-live="polite">
        {obligations.length === 0 ? (
          <div className={`card ${styles.dataCard}`}>
            <h2 className="t-h3">{t('emptyTitle')}</h2>
            <p className="t-body txt-secondary">{t('emptyBody')}</p>
            <Link href="/check" className="btn btn-secondary">{tc('checkButton')}</Link>
          </div>
        ) : obligations.map((item) => {
          const days = obligationDays(item.expiry, today)
          const status = days === 0 ? t('expiresToday') : days > 0 ? t('daysLeft', { days }) : t('pastDue', { days: Math.abs(days) })
          return (
            <article className={`card ${styles.dataCard}`} key={item.id}>
              <div className={styles.dataHeader}>
                <div>
                  <h2 className="t-h3">{tc(`obligation.${item.type}`)}</h2>
                  <p className="t-small txt-secondary"><bdi dir="ltr">{longDate(item.expiry, locale)}</bdi></p>
                  <p className="t-caption txt-muted">{status}</p>
                </div>
                <button type="button" className="btn btn-ghost" onClick={() => removeObligation(item.id)}>
                  {t('remove')}
                </button>
              </div>
              <p className="t-caption txt-muted">{t('checkForRules')}</p>
            </article>
          )
        })}
      </section>

      <form className={`card ${styles.formCard}`} onSubmit={save} style={{ marginTop: 18 }}>
        <h2 className="t-h3">{t('addTitle')}</h2>
        <div className={styles.fieldGroup}>
          <label className="field-label" htmlFor="document-type">{t('typeLabel')}</label>
          <select id="document-type" className="field" value={type} onChange={(event) => setType(event.target.value as ObligationType)}>
            {TYPES.map((value) => <option key={value} value={value}>{tc(`obligation.${value}`)}</option>)}
          </select>
        </div>
        <div className={styles.fieldGroup}>
          <label className="field-label" htmlFor="document-expiry">{t('expiryLabel')}</label>
          <input id="document-expiry" className="field" type="date" value={expiry} onChange={(event) => { setExpiry(event.target.value); setError(false) }} required />
          {error && <p className="t-small" role="alert" style={{ color: 'var(--bad-fg)' }}>{t('invalidDate')}</p>}
        </div>
        <button className="btn btn-primary" type="submit" disabled={!expiry}>{t('save')}</button>
      </form>
    </div>
  )
}
