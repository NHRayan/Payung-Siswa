// Author: Nahid Hasan Rayan (NHR)
'use client'
// Ready to submit: the counter checklist in the order UTM International checks it.
import { FEATURES } from '@/lib/features'
import { useTranslations, useLocale } from 'next-intl'
import { Printer, CalendarCheck, MessageCircle, CircleCheck } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { StatusChip } from '@/components/canopy/Canopy'
import { useNhr } from '@/components/NhrSheet'
import { usePlan } from '@/lib/usePlan'
import { READY_ITEMS } from '@/lib/renewal'
import { setReadyItem } from '@/lib/repo'
import { dayLabel } from '@/lib/format'
import styles from '@/styles/workspace.module.css'

export function ReadyScreen() {
  const t = useTranslations('ready')
  const locale = useLocale()
  const { store, plan, hydrated } = usePlan()
  const { open: openNhr } = useNhr()
  if (!hydrated) return <div className={styles.page} aria-busy="true" />

  const done = READY_ITEMS.filter((i) => store.readyDone.includes(i)).length
  const all = done === READY_ITEMS.length

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.headText}>
          <Link href="/plan" className={`${styles.linkBtn} ${styles.noPrint}`}>{t('back')}</Link>
          <h1 className={styles.title}>{t('title')}</h1>
          <p className={styles.lead}>{plan ? t('lead', { date: dayLabel(plan.dates.target, locale), last: dayLabel(plan.dates.lastDay, locale) }) : t('leadNoDate')}</p>
        </div>
        <div className={`${styles.actions} ${styles.noPrint}`}>
          <button type="button" className={styles.btn} onClick={() => window.print()}><Printer size={16} aria-hidden="true" />{t('print')}</button>
          <Link href={FEATURES.officeVisits ? '/requests/new' : '/offices'} className={styles.btnPrimary}><CalendarCheck size={16} aria-hidden="true" />{t(FEATURES.officeVisits ? 'book' : 'hours')}</Link>
        </div>
      </header>

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="checklist">
          <div className={styles.cardHead}>
            <h2 id="checklist" className={styles.cardTitle}>{t('checklist')}</h2>
            <StatusChip tone={all ? 'ok' : 'soon'}>{t('count', { done, total: READY_ITEMS.length })}</StatusChip>
          </div>
          <ul className={styles.rows}>
            {READY_ITEMS.map((id, i) => {
              const on = store.readyDone.includes(id)
              return (
                <li key={id} className={styles.row}>
                  <input id={`r-${id}`} type="checkbox" className={styles.checkbox} checked={on} onChange={() => setReadyItem(id, !on)} />
                  <label htmlFor={`r-${id}`} className={styles.rowText}>
                    <span className={`${styles.rowTitle} ${on ? styles.done : ''}`}>{i + 1}. {t(`items.${id}.title`)}</span>
                    <span className={styles.rowMeta}>{t(`items.${id}.hint`)}</span>
                  </label>
                </li>
              )
            })}
          </ul>
        </section>

        <div className={styles.page}>
          <section className={all ? styles.note : styles.warn} role="status">
            <CircleCheck size={18} aria-hidden="true" />
            <span>{all ? t('readyAll') : t('notYet', { left: READY_ITEMS.length - done })}</span>
          </section>
          <section className={styles.card} aria-labelledby="visit">
            <h2 id="visit" className={styles.cardTitle}>{t('visit.title')}</h2>
            <p className={styles.cardSub}>{t('visit.where')}</p>
            <ul className={styles.money}>
              <li><span className={styles.rowTitle}>{t('visit.monThu')}</span><span>9:00–12:45 · 2:00–4:30</span></li>
              <li><span className={styles.rowTitle}>{t('visit.fri')}</span><span>9:00–12:15 · 2:45–4:30</span></li>
              <li><span className={styles.rowTitle}>{t('visit.weekend')}</span><span>{t('visit.closed')}</span></li>
            </ul>
            <p className={styles.note}>{t('visit.tip')}</p>
            <p className={styles.source}>{t('visit.travel')}</p>
          </section>
          <section className={`${styles.card} ${styles.noPrint}`} aria-labelledby="missing">
            <h2 id="missing" className={styles.cardTitle}>{t('missing.title')}</h2>
            <p className={styles.cardSub}>{t('missing.lead')}</p>
            <button type="button" className={styles.btn} onClick={() => openNhr(null, t('missing.prompt'))}><MessageCircle size={16} aria-hidden="true" />{t('missing.ask')}</button>
          </section>
        </div>
      </div>
    </div>
  )
}
