// Author: Nahid Hasan Rayan (NHR)
'use client'
// My journey: the ten renewal steps in three phases, with a detail panel for the selected step.
import { useEffect, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { CalendarPlus, ExternalLink, MapPin, MessageCircle, Check, ArrowRight } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { StatusChip, DateRail } from '@/components/canopy/Canopy'
import { useNhr } from '@/components/NhrSheet'
import { usePlan, gaugeFor } from '@/lib/usePlan'
import { STEPS, SOURCES, type StepId, type Phase } from '@/lib/renewal'
import { facultyOf } from '@/lib/faculty'
import { FEATURES } from '@/lib/features'
import { readStore } from '@/lib/repo'
import { setRenewalStep } from '@/lib/repo'
import { dayLabel } from '@/lib/format'
import { buildEventsIcs, downloadIcs } from '@/lib/ics'
import styles from '@/styles/workspace.module.css'
import js from '@/styles/journey.module.css'

const PHASES: Phase[] = ['prepare', 'pay', 'collect']
const MAPS: Partial<Record<string, string>> = { utmi: SOURCES.utmiMap, mjiit: SOURCES.mjiitMap }
/** The letters step happens at the student's own faculty office: MJIIT Building, or Menara Razak for FAI. */
function placeMap(where: string): string | undefined {
  return where === 'mjiit' && facultyOf(readStore().profile?.programme) === 'FAI' ? SOURCES.utmiMap : MAPS[where]
}

export function PlanScreen() {
  const t = useTranslations('journey')
  const locale = useLocale()
  const params = useSearchParams()
  const { store, today, plan, hydrated } = usePlan()
  const { open: openNhr } = useNhr()
  const [selected, setSelected] = useState<StepId | null>(null)
  const day = (s: string, year = false) => dayLabel(s, locale, { year })

  useEffect(() => {
    const q = params.get('step')
    if (q && STEPS.some((s) => s.id === q)) setSelected(q as StepId)
  }, [params])

  if (!hydrated) return <div className={styles.page} aria-busy="true" />
  if (!plan) {
    return (
      <div className={styles.page}>
        <div className={`${styles.card} ${styles.empty}`}>
          <h1 className={styles.title}>{t('empty.title')}</h1>
          <p className={styles.lead}>{t('empty.lead')}</p>
          <Link href="/welcome/documents" className={styles.btnPrimary}>{t('empty.cta')}</Link>
        </div>
      </div>
    )
  }

  const d = plan.dates
  const done = new Set(store.renewalDone)
  const current = selected ?? plan.nextStep ?? STEPS[0]!.id
  const step = STEPS.find((s) => s.id === current)!
  const g = gaugeFor(d, today)
  const due = plan.dueDate(step)
  const todo = t.raw(`steps.${step.id}.todo`) as string[]

  const chipFor = (id: StepId) => {
    if (done.has(id)) return <StatusChip tone="ok">{t('chip.done')}</StatusChip>
    if (id === plan.nextStep) return <StatusChip tone="soon">{t('chip.next')}</StatusChip>
    return <StatusChip tone="neutral">{t('chip.todo')}</StatusChip>
  }

  const calendar = () => downloadIcs(buildEventsIcs([
    { date: d.start, title: `Payung · ${t('rail.start')}`, key: 'j-start' },
    { date: d.target, title: `Payung · ${t('rail.target')}`, key: 'j-target' },
    { date: d.lastDay, title: `Payung · ${t('rail.lastDay')}`, key: 'j-last' },
    { date: d.expiry, title: `Payung · ${t('rail.expiry')}`, key: 'j-expiry' },
  ], t('calendarNote')), 'payung-journey.ics')

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.headText}>
          <span className={styles.kicker}>{t('kicker')}</span>
          <h1 className={styles.title}>{t('title')}</h1>
          <p className={styles.lead}>{t('summary', { expiry: day(d.expiry, true), done: plan.doneCount, total: STEPS.length })}</p>
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.btn} onClick={calendar}><CalendarPlus size={16} aria-hidden="true" />{t('calendar')}</button>
          <Link href="/plan/ready" className={styles.btnPrimary}>{t('ready')}<ArrowRight size={16} aria-hidden="true" className={styles.flip} /></Link>
        </div>
      </header>

      <section className={styles.card} aria-label={t('rail.label')}>
        <DateRail todayAt={g.progress} todayLabel={t('rail.today', { date: day(today) })} points={[
          { label: t('rail.start'), date: day(d.start), tone: 'jade', at: g.startAt },
          { label: t('rail.target'), date: day(d.target), tone: 'sun', at: g.sunAt },
          { label: t('rail.lastDay'), date: day(d.lastDay), tone: 'ember', at: g.emberAt },
          { label: t('rail.expiry'), date: day(d.expiry), tone: 'ink', at: 1 },
        ]} />
        <p className={styles.source}>{t('costLine')}</p>
      </section>

      <div className={js.layout}>
        <div className={js.steps}>
          {PHASES.map((phase) => (
            <section key={phase} aria-labelledby={`ph-${phase}`} className={js.phase}>
              <h2 id={`ph-${phase}`} className={js.phaseTitle}>{t(`phase.${phase}`)}</h2>
              <ol className={js.list}>
                {STEPS.filter((s) => s.phase === phase).map((s) => {
                  const n = STEPS.indexOf(s) + 1
                  const sd = plan.dueDate(s)
                  return (
                    <li key={s.id}>
                      <button type="button" className={js.step} aria-current={s.id === current ? 'step' : undefined} onClick={() => setSelected(s.id)}>
                        <span className={`${js.num} ${done.has(s.id) ? js.numDone : ''}`} aria-hidden="true">{done.has(s.id) ? <Check size={14} strokeWidth={2.5} /> : String(n).padStart(2, '0')}</span>
                        <span className={styles.rowText}>
                          <span className={`${styles.rowTitle} ${done.has(s.id) ? styles.done : ''}`}>{t(`steps.${s.id}.title`)}</span>
                          <span className={styles.rowMeta}>{sd ? t('when.by', { date: day(sd) }) : t('when.after')}</span>
                        </span>
                        {chipFor(s.id)}
                      </button>
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
          <p className={styles.warn}>{t('conflict')}</p>
        </div>

        <aside className={`${styles.card} ${js.detail}`} aria-labelledby="step-title" aria-live="polite">
          <div className={styles.cardHead}>{chipFor(step.id)}<span className={styles.rowMeta}>{t('stepOf', { n: STEPS.indexOf(step) + 1, total: STEPS.length })}</span></div>
          <h2 id="step-title" className={js.detailTitle}>{t(`steps.${step.id}.title`)}</h2>
          <p className={styles.lead}>{t(`steps.${step.id}.why`)}</p>
          <dl className={js.facts}>
            <div><dt>{t('detail.when')}</dt><dd>{due ? (step.dueBy === 'target' ? t('when.target', { date: day(due), last: day(d.lastDay) }) : t('when.by', { date: day(due) })) : t('when.after')}</dd></div>
            <div><dt>{t('detail.who')}</dt><dd>{t(`steps.${step.id}.who`)}</dd></div>
            <div><dt>{t('detail.cost')}</dt><dd>{t(`steps.${step.id}.cost`)}</dd></div>
          </dl>
          <h3 className={js.todoTitle}>{t('detail.todo')}</h3>
          <ul className={js.todo}>{todo.map((x) => <li key={x}>{x}</li>)}</ul>
          <div className={styles.actions}>
            <button type="button" className={done.has(step.id) ? styles.btn : styles.btnPrimary} onClick={() => setRenewalStep(step.id, !done.has(step.id))}>
              <Check size={16} aria-hidden="true" />{done.has(step.id) ? t('detail.undo') : t('detail.mark')}
            </button>
            {step.id === 'letters' && <Link href="/requests/new/letter" className={styles.btn}>{t('detail.letters')}<ArrowRight size={14} aria-hidden="true" className={styles.flip} /></Link>}
            {step.id === 'pay_fee' && <a href={SOURCES.payhub} target="_blank" rel="noopener noreferrer" className={styles.btn}>payhub.utm.my<ExternalLink size={14} aria-hidden="true" /></a>}
            {step.id === 'myutm_docs' && <a href={SOURCES.myutm} target="_blank" rel="noopener noreferrer" className={styles.btn}>MyUTM<ExternalLink size={14} aria-hidden="true" /></a>}
            {step.where && MAPS[step.where] && <a href={placeMap(step.where)} target="_blank" rel="noopener noreferrer" className={styles.btn}><MapPin size={16} aria-hidden="true" />{t('detail.directions')}</a>}
            {step.id === 'submit' && <Link href={FEATURES.officeVisits ? '/requests/new' : '/offices'} className={styles.btn}>{t(FEATURES.officeVisits ? 'detail.book' : 'detail.hours')}</Link>}
            <button type="button" className={styles.btn} onClick={() => openNhr(null, t('detail.askPrompt', { step: t(`steps.${step.id}.title`) }))}>
              <MessageCircle size={16} aria-hidden="true" />{t('detail.ask')}
            </button>
          </div>
          <p className={styles.source}>{t('detail.source')} <a href={step.source} target="_blank" rel="noopener noreferrer">{new URL(step.source).hostname}</a></p>
        </aside>
      </div>
    </div>
  )
}
