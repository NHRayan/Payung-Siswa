// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useEffect, useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { checkObligation } from '@payung/engine'
import { JOURNEY_STEP_KEYS, type JourneyStep, type ObligationType } from '@payung/contract'
import { Link } from '@/i18n/navigation'
import { useStore } from '@/lib/repoBridge'
import { useToday } from '@/lib/useToday'
import { useRuleSet } from '@/lib/useRules'
import { longDate, obligationDays } from '@/lib/format'
import { alertLevel, pickPrimary, readiness } from '@/lib/dashboard'
import styles from '@/styles/portal.module.css'
import d from '@/styles/dashboard.module.css'

type Part = 'Morning' | 'Afternoon' | 'Evening'
type Appt = { id: string; ref: string; status: string; typeTitle: string; startsAt: string | null; requestedAt: string }
const tone = (s: string): string => (s === 'confirmed' || s === 'completed' ? 'pill-verified' : s === 'requested' ? 'pill-warn' : 'pill-draft')

export function HomeScreen() {
  const t = useTranslations('portal.home')
  const td = useTranslations('portal.documents')
  const tk = useTranslations('check')
  const tp = useTranslations('plan')
  const locale = useLocale()
  const today = useToday()
  const store = useStore()
  const { data: ruleSet } = useRuleSet()
  const [part, setPart] = useState<Part>('Morning')
  const [rows, setRows] = useState<Appt[] | null>(null)

  useEffect(() => {
    const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kuala_Lumpur' }).format(new Date()))
    setPart(h < 12 ? 'Morning' : h < 18 ? 'Afternoon' : 'Evening')
    let live = true
    fetch('/api/v1/appointments').then((r) => (r.ok ? r.json() : null)).then((x: { items: Appt[] } | null) => { if (live) setRows(x?.items ?? null) }).catch(() => {})
    return () => { live = false }
  }, [])

  const primary = useMemo(() => pickPrimary(store.obligations), [store.obligations])
  const result = useMemo(
    () => (primary && ruleSet ? checkObligation({ type: primary.type as ObligationType, expiry: primary.expiry, today }, ruleSet) : null),
    [primary, ruleSet, today],
  )
  const ready = useMemo(() => readiness(store.obligations, today), [store.obligations, today])
  const steps: JourneyStep[] = useMemo(() => {
    const statuses = primary ? store.obligations.find((o) => o.id === primary.id)?.steps?.[0] : undefined
    return JOURNEY_STEP_KEYS.map((key) => ({ key, status: statuses?.find((s) => s.key === key)?.status ?? 'todo' })) as JourneyStep[]
  }, [primary, store.obligations])

  const days = primary ? obligationDays(primary.expiry, today) : null
  const applyDays = result?.applyBy ? obligationDays(result.applyBy, today) : null
  const level = alertLevel(days, applyDays)
  const finished = steps.filter((s) => s.status !== 'todo').length
  const upcoming = steps.filter((s) => s.status === 'todo').slice(0, 3)
  const typeLabel = primary ? tk(`obligation.${primary.type}` as 'obligation.student_pass') : ''
  const fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'Asia/Kuala_Lumpur' })

  return (
    <div className={`content ${d.wide}`}>
      <header className={styles.pageIntro}>
        <p className="t-kicker">Payung Siswa</p>
        <h1 className="t-h1">{t(`greet${part}` as 'greetMorning')}</h1>
      </header>

      {level !== 'none' && (
        <div className={d.alert} role={level === 'late' ? 'alert' : 'status'} style={{ marginBottom: 12 }}>
          <p className="t-body">{level === 'late' ? t('alertLate', { type: typeLabel }) : t('alertSoon')}</p>
          <Link href="/plan" className="btn btn-link">{t('journeyAll')}</Link>
        </div>
      )}

      <div className={d.grid}>
        <section className={`card ${d.hero} ${d.s8}`} aria-live="polite">
          <div className={d.heroTop}>
            <p className="t-kicker">{t('nextDate')}</p>
            {days !== null && <span className={`pill ${level === 'late' ? 'pill-draft' : level === 'soon' ? 'pill-warn' : 'pill-verified'}`}>{t(level === 'late' ? 'statusLate' : level === 'soon' ? 'statusSoon' : 'statusOk')}</span>}
          </div>
          {primary && days !== null ? (
            <>
              <p className="t-h3">{typeLabel}</p>
              <p className={d.heroNumber}>{days === 0 ? td('expiresToday') : days > 0 ? td('daysLeft', { days }) : td('pastDue', { days: Math.abs(days) })}</p>
              <p className="t-small txt-secondary">{longDate(primary.expiry, locale)}{result?.applyBy ? ` | ${t('applyBy', { date: longDate(result.applyBy, locale) })}` : ''}</p>
              <p className="t-caption txt-muted">{t('sourceNote')}</p>
            </>
          ) : (
            <>
              <p className="t-h3">{t('noDates')}</p>
              <Link href="/check" className="btn btn-primary">{t('addDate')}</Link>
            </>
          )}
        </section>

        <section className={`card ${styles.dataCard} ${d.s4}`} aria-labelledby="ready-h">
          <h2 id="ready-h" className="t-h3">{t('readinessTitle')}</h2>
          <div className={d.stats} style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            {([['valid', ready.valid], ['expiring', ready.expiring], ['expired', ready.expired], ['missing', ready.missing]] as const).map(([k, n]) => (
              <div key={k} className={d.statBox}><span className={d.statValue}>{n}</span><span className="t-caption txt-secondary">{t(k)}</span></div>
            ))}
          </div>
          <p className="t-caption txt-muted">{t('readinessNote')}</p>
          <Link href="/documents" className="btn btn-link">{t('documents')}</Link>
        </section>

        <section className={`card ${styles.dataCard} ${d.s7}`} aria-labelledby="j-h">
          <h2 id="j-h" className="t-h3">{t('journeyTitle')}</h2>
          {primary ? (
            <>
              <p className="t-small txt-secondary">{t('journeyCount', { done: finished, total: steps.length })}</p>
              <div className={d.bar} role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={finished}><div className={d.barFill} style={{ width: `${(finished / steps.length) * 100}%` }} /></div>
              <div>
                {upcoming.map((s, i) => (
                  <div key={s.key} className={d.stepRow}>
                    <span className={`${d.stepNum} ${i === 0 ? d.stepNow : ''}`}>{finished + i + 1}</span>
                    <span className="t-body">{tp(`step.${s.key}` as 'step.gather_documents')}</span>
                  </div>
                ))}
              </div>
            </>
          ) : <p className="t-body txt-secondary">{t('journeyEmpty')}</p>}
          <Link href="/plan" className="btn btn-secondary">{t('journeyAll')}</Link>
        </section>

        <section className={`card ${styles.dataCard} ${d.s5}`} aria-labelledby="r-h">
          <h2 id="r-h" className="t-h3">{t('requestsTitle')}</h2>
          {rows && rows.length > 0 ? rows.slice(0, 3).map((a) => (
            <Link key={a.id} href="/appointments" className={d.reqRow}>
              <span><span className="t-body">{a.typeTitle}</span><br /><span className="t-caption txt-muted">{fmt.format(new Date(a.startsAt ?? a.requestedAt))}</span></span>
              <span className={`pill ${tone(a.status)}`}>{t(`status.${a.status}` as 'status.requested')}</span>
            </Link>
          )) : <p className="t-body txt-secondary">{t('requestsEmpty')}</p>}
          <Link href="/appointments" className="btn btn-secondary">{t('requestsNew')}</Link>
        </section>

        <section className={`card ${styles.dataCard} ${d.s7}`}>
          <h2 className="t-h3">{t('askTitle')}</h2>
          <p className="t-small txt-secondary">{t('askBody')}</p>
          <Link href="/help" className="btn btn-primary">{t('askCta')}</Link>
        </section>

        <section className={`card ${styles.dataCard} ${d.s5}`}>
          <h2 className="t-h3">{t('officesTitle')}</h2>
          <p className="t-small txt-secondary">{t('officesBody')}</p>
          <Link href="/offices" className="btn btn-secondary">{t('officesCta')}</Link>
        </section>
      </div>
    </div>
  )
}
