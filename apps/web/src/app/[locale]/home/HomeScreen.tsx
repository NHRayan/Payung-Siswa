// Author: Nahid Hasan Rayan (NHR)
'use client'
// Home: one next step under the canopy, document health, this week, requests, Ask NHR, open now.
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowRight, Plus, ScanLine, Send, Phone, Mail } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { CanopyGauge, StatusChip } from '@/components/canopy/Canopy'
import { CountUp } from '@/components/canopy/CountUp'
import { useNhr } from '@/components/NhrSheet'
import { usePlan, gaugeFor, countdownKey } from '@/lib/usePlan'
import { docHealth, STEPS, SOURCES, type StepId } from '@/lib/renewal'
import { setRenewalStep, snoozeNextStep } from '@/lib/repo'
import { OFFICE_HOURS, openState, shortTime } from '@/lib/officeHours'
import { facultyOf } from '@/lib/faculty'
import { useStore } from '@/lib/useStore'
import { dayLabel, longDayLabel } from '@/lib/format'
import { useCases, useAppointments, kindOf, shownStatus, STATUS_TONE } from '@/lib/requests'
import { NightLayers } from '@/components/ui/night-field'
import { Reveal } from '@/components/ui/reveal'
import { PushNudge } from '@/components/PushNudge'
import { QuoteCard } from '@/components/QuoteCard'
import styles from '@/styles/workspace.module.css'

const PROMPTS = ['p1', 'p2', 'p3'] as const

function greetingKey(): 'morning' | 'afternoon' | 'evening' {
  const h = (new Date().getUTCHours() + 8) % 24
  return h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'
}

export function HomeScreen() {
  const t = useTranslations('home2')
  const tj = useTranslations('journey')
  const locale = useLocale()
  const { store, today, plan, hydrated } = usePlan()
  const { open: openNhr } = useNhr()
  const [question, setQuestion] = useState('')
  const day = (s: string, year = false) => dayLabel(s, locale, { year })

  if (!hydrated) return <div className={styles.page} aria-busy="true" />

  const name = store.profile?.displayName
  const health = docHealth(store, today)
  const attention = health.filter((h) => h.tone === 'late').length
  const snoozed = store.snoozedOn === today
  const next = plan?.nextStep ?? null

  const ask = (e: FormEvent) => {
    e.preventDefault()
    openNhr(null, question.trim() || undefined)
    setQuestion('')
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.headText}>
          <span className={styles.date}>{longDayLabel(today, locale)}</span>
          <h1 className={styles.title}>{name ? t(`greet.${greetingKey()}`, { name }) : t('greetPlain')}</h1>
          <p className={styles.lead}>
            {!plan ? t('status.setup') : attention > 0 ? t('status.attention', { n: attention }) : next ? t('status.one') : t('status.clear')}
          </p>
        </div>
        <div className={styles.actions}>
          <Link href="/documents" className={styles.btn}><ScanLine size={16} strokeWidth={2} aria-hidden="true" />{t('addDocument')}</Link>
          <Link href="/requests/new" className={styles.btnPrimary}><Plus size={16} strokeWidth={2} aria-hidden="true" />{t('newRequest')}</Link>
        </div>
      </header>

      {plan ? <NextStepHero plan={plan} today={today} next={next} snoozed={snoozed} /> : <SetupHero />}

      <QuoteCard />

      <section aria-labelledby="health">
        <h2 id="health" className="sr-only">{t('health')}</h2>
        <ul className={styles.tiles}>
          {health.map((h) => (
            <li key={h.key}>
              <Link href={h.status === 'add' ? `/welcome/documents?type=${h.key}` : '/documents'} className={styles.tile}>
                <span className={styles.tileName}>{t(`docs.${h.key}`)}</span>
                <StatusChip tone={h.tone}>{tj(`health.${h.status}`)}</StatusChip>
                <span className={styles.tileMeta}>
                  {h.status === 'add' ? t('docMeta.add')
                    : h.key === 'passport' ? (h.blankPages == null ? t('docMeta.passportNoPages', { months: h.monthsLeft ?? 0 }) : t('docMeta.passport', { months: h.monthsLeft ?? 0, pages: h.blankPages }))
                    : h.key === 'ikad' ? t('docMeta.ikad')
                    : h.key === 'student_pass' && plan ? (today < plan.dates.start ? t('docMeta.renewFrom', { date: day(plan.dates.start) }) : t('docMeta.submitBy', { date: day(plan.dates.target) }))
                    : t('docMeta.expires', { date: day(h.expiry!, true) })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {plan && <PushNudge />}

      {plan && <Insights plan={plan} today={today} />}

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="week">
          <div className={styles.cardHead}>
            <h2 id="week" className={styles.cardTitle}>{t('week.title')}</h2>
            {plan && <span className={styles.cardSub}>{t('week.progress', { done: plan.doneCount, total: STEPS.length })}</span>}
          </div>
          {plan ? (
            <ul className={styles.rows}>
              {STEPS.filter((s) => !store.renewalDone.includes(s.id)).slice(0, 4).map((s) => {
                const due = plan.dueDate(s)
                return (
                  <li key={s.id} className={styles.row}>
                    <input type="checkbox" className={styles.checkbox} id={`wk-${s.id}`} checked={false} onChange={() => setRenewalStep(s.id, true)} />
                    <label htmlFor={`wk-${s.id}`} className={styles.rowText}>
                      <span className={styles.rowTitle}>{tj(`steps.${s.id}.title`)}</span>
                      <span className={styles.rowMeta}>{due ? t('week.by', { date: day(due) }) : tj('when.after')}</span>
                    </label>
                    <Link href={`/plan?step=${s.id}`} className={styles.linkBtn}>{t('week.open')}</Link>
                  </li>
                )
              })}
            </ul>
          ) : <p className={styles.cardSub}>{t('week.empty')}</p>}
          {plan && <Link href="/plan/ready" className={styles.linkBtn}>{t('week.ready')} <ArrowRight size={14} aria-hidden="true" className={styles.flip} /></Link>}
        </section>

        <section className={styles.card} aria-labelledby="ask">
          <h2 id="ask" className={styles.cardTitle}>{t('ask.title')}</h2>
          <form onSubmit={ask} className={styles.askRow}>
            <label className="sr-only" htmlFor="q">{t('ask.label')}</label>
            <input id="q" className={styles.input} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={t('ask.placeholder')} />
            <button type="submit" className={styles.btnPrimary} aria-label={t('ask.send')}><Send size={16} aria-hidden="true" /></button>
          </form>
          <div className={styles.chips}>
            {PROMPTS.map((p) => (
              <button key={p} type="button" className={styles.suggest} onClick={() => openNhr(null, t(`ask.${p}`))}>{t(`ask.${p}`)}</button>
            ))}
          </div>
          <p className={styles.cardSub}>{t('ask.care')} <Link href="/offices" className={styles.linkBtn}>{t('ask.careLink')}</Link></p>
        </section>

        <RecentRequests />

        <OpenNow />
      </div>
    </div>
  )
}

function NextStepHero({ plan, today, next, snoozed }: { plan: NonNullable<ReturnType<typeof usePlan>['plan']>; today: string; next: StepId | null; snoozed: boolean }) {
  const t = useTranslations('home2')
  const tj = useTranslations('journey')
  const locale = useLocale()
  const day = (s: string) => dayLabel(s, locale)
  const d = plan.dates
  const g = gaugeFor(d, today)
  const ck = countdownKey(plan.countdown)
  const value = String(plan.countdown.days)
  const unit = t(`gauge.${ck}`, { n: plan.countdown.days })
  const doIt = next === 'letters'
    ? <Link href="/requests/new/letter" className={styles.btnRain}>{t('hero.doIt')}<ArrowRight size={16} aria-hidden="true" className={styles.flip} /></Link>
    : next === 'pay_fee'
      ? <a href={SOURCES.payhub} target="_blank" rel="noopener noreferrer" className={styles.btnRain}>{t('hero.doIt')}<ArrowRight size={16} aria-hidden="true" className={styles.flip} /></a>
      : <Link href={next ? `/plan?step=${next}` : '/plan'} className={styles.btnRain}>{t('hero.doIt')}<ArrowRight size={16} aria-hidden="true" className={styles.flip} /></Link>

  return (
    <section className={styles.hero} aria-labelledby="next-step">
      <NightLayers />
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <span className={styles.heroKicker}>{t('hero.kicker')}</span>
          {next && !snoozed ? (
            <>
              <h2 id="next-step" className={styles.heroTitle}>{tj(`steps.${next}.title`)}</h2>
              <p className={styles.heroReason}>{next === 'letters' ? t('hero.lettersReason', { start: day(d.start) }) : tj(`steps.${next}.why`)}</p>
              <div className={styles.heroActions}>
                {doIt}
                <Link href="/plan" className={styles.btnGhostNight}>{t('hero.all')}</Link>
                <button type="button" className={styles.heroLink} onClick={() => snoozeNextStep(today)}>{t('hero.tomorrow')}</button>
              </div>
            </>
          ) : (
            <>
              <h2 id="next-step" className={styles.heroTitle}>{next ? t('hero.snoozed') : t('hero.allDone')}</h2>
              <div className={styles.heroActions}><Link href="/plan" className={styles.btnGhostNight}>{t('hero.all')}</Link></div>
            </>
          )}
        </div>
        <div className={styles.heroGauge}>
          <CanopyGauge size="lg" progress={g.progress} sunAt={g.sunAt} emberAt={g.emberAt} value={<CountUp to={plan.countdown.days} />} unit={unit} label={`${value} ${unit}`} />
          <dl className={styles.heroDates}>
            <div><dd>{day(d.start)}</dd><dt>{t('dates.start')}</dt></div>
            <div><dd><span className={styles.dotSun} aria-hidden="true" />{day(d.target)}</dd><dt>{t('dates.target')}</dt></div>
            <div><dd><span className={styles.dotEmber} aria-hidden="true" />{day(d.lastDay)}</dd><dt>{t('dates.lastDay')}</dt></div>
          </dl>
        </div>
      </div>
    </section>
  )
}

function SetupHero() {
  const t = useTranslations('home2')
  return (
    <section className={styles.hero} aria-labelledby="setup">
      <NightLayers />
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <span className={styles.heroKicker}>{t('setup.kicker')}</span>
          <h2 id="setup" className={styles.heroTitle}>{t('setup.title')}</h2>
          <p className={styles.heroReason}>{t('setup.lead')}</p>
          <div className={styles.heroActions}>
            <Link href="/welcome/documents" className={styles.btnRain}>{t('setup.cta')}<ArrowRight size={16} aria-hidden="true" className={styles.flip} /></Link>
          </div>
        </div>
        <div className={styles.heroGauge}>
          <CanopyGauge size="lg" progress={0} sunAt={0.43} emberAt={0.57} value="–" unit={t('setup.gauge')} label={t('setup.gauge')} />
        </div>
      </div>
    </section>
  )
}

function OpenNow() {
  const t = useTranslations('home2')
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  const days = t.raw('days') as string[]
  // FAI publishes no counter hours, so FAI students do not see the MJIIT office as their own.
  const faculty = facultyOf(useStore().profile?.programme)
  return (
    <section className={styles.card} aria-labelledby="open-now">
      <div className={styles.cardHead}>
        <h2 id="open-now" className={styles.cardTitle}>{t('open.title')}</h2>
        <Link href="/offices" className={styles.linkBtn}>{t('open.all')}</Link>
      </div>
      <ul className={styles.rows}>
        {OFFICE_HOURS.filter((o) => o.home && !(o.id === 'mjiit-office' && faculty === 'FAI')).map((o) => {
          const s = now === null ? null : openState(o, now)
          return (
            <li key={o.id} className={styles.row}>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>{t(`open.${o.id}`)}</span>
                <span className={styles.rowMeta}>
                  {!s ? '' : s.kind === 'open' ? t('open.until', { time: shortTime(s.until) })
                    : s.kind === 'emergency' ? t('open.emergency', { day: days[s.opensDay]!, time: shortTime(s.opensAt) })
                    : s.sameDay ? t('open.later', { time: shortTime(s.opensAt) }) : t('open.opens', { day: days[s.opensDay]!, time: shortTime(s.opensAt) })}
                </span>
              </span>
              {s && <StatusChip tone={s.kind === 'open' ? 'ok' : s.kind === 'emergency' ? 'soon' : 'neutral'}>{t(`open.${s.kind}`)}</StatusChip>}
              {o.phone && <a href={`tel:${o.phone}`} className={styles.linkBtn} aria-label={t('open.call', { office: t(`open.${o.id}`) })}><Phone size={16} aria-hidden="true" /></a>}
              {o.email && <a href={`mailto:${o.email}`} className={styles.linkBtn} aria-label={t('open.email', { office: t(`open.${o.id}`) })}><Mail size={16} aria-hidden="true" /></a>}
            </li>
          )
        })}
      </ul>
      <p className={styles.source}>{t('open.holidays')}</p>
    </section>
  )
}

function RecentRequests() {
  const t = useTranslations('home2')
  const tr = useTranslations('requests')
  const cases = useCases()
  const appts = useAppointments()
  const items = (cases.data ?? []).slice(0, 3)
  return (
    <section className={styles.card} aria-labelledby="requests">
      <div className={styles.cardHead}>
        <h2 id="requests" className={styles.cardTitle}>{t('requests.title')}</h2>
        <Link href="/requests" className={styles.linkBtn}>{t('requests.all')}</Link>
      </div>
      {items.length === 0 ? (
        <p className={styles.cardSub}>{t('requests.empty')}</p>
      ) : (
        <ul className={styles.rows}>
          {items.map((c) => {
            const st = shownStatus(c.status, (appts.data ?? []).find((a) => a.ref === c.ref))
            return (
              <li key={c.id}>
                <Link href={`/requests/${c.id}`} className={styles.row}>
                  <span className={styles.rowText}>
                    <span className={styles.rowTitle}>{c.subject}</span>
                    <span className={styles.rowMeta}>{tr(`kind.${kindOf(c)}`)} · {tr(`expect.${st}`)}</span>
                  </span>
                  <StatusChip tone={STATUS_TONE[st]}>{tr(`status.${st}`)}</StatusChip>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      <Link href="/requests/new" className={styles.btn}><Plus size={16} aria-hidden="true" />{t('requests.new')}</Link>
    </section>
  )
}

/** What this means for you: plain sentences worked out from the plan and requests, most urgent first. */
function Insights({ plan, today }: { plan: NonNullable<ReturnType<typeof usePlan>['plan']>; today: string }) {
  const t = useTranslations('home2.insights')
  const tr = useTranslations('roadmap')
  const locale = useLocale()
  const cases = useCases()
  const day = (x: string, year = false) => dayLabel(x, locale, { year })
  const daysTo = (x: string) => Math.round((Date.parse(x) - Date.parse(today)) / 86_400_000)
  const items: { tone: 'late' | 'soon' | 'ok'; text: string; href?: string }[] = []
  for (const w of plan.warnings) {
    items.push({ tone: 'late', href: '/plan', text: w.kind === 'insurance_ends_before_target'
      ? tr('warn.insurance', { date: day(w.insuranceExpiry, true), target: day(plan.dates.target) })
      : w.kind === 'passport_validity_short' ? tr('warn.passport', { months: w.monthsAtTarget }) : tr('warn.pages', { pages: w.blankPages }) })
  }
  const waiting = (cases.data ?? []).filter((c) => c.status === 'awaiting_student').length
  if (waiting > 0) items.push({ tone: 'late', href: '/requests', text: t('reply', { n: waiting }) })
  const toStart = daysTo(plan.dates.start), toTarget = daysTo(plan.dates.target), toLast = daysTo(plan.dates.lastDay)
  if (toStart > 0 && toStart <= 21) items.push({ tone: 'soon', href: '/requests/new/letter', text: t('letters', { n: toStart }) })
  else if (toStart > 21) items.push({ tone: 'ok', text: t('calm', { date: day(plan.dates.start), n: toStart }) })
  else if (toTarget >= 0) items.push({ tone: 'soon', href: '/plan/ready', text: t('submit', { n: toTarget, date: day(plan.dates.target) }) })
  else if (toLast >= 0) items.push({ tone: 'late', href: '/plan/ready', text: t('last', { n: toLast, date: day(plan.dates.lastDay) }) })
  items.push({ tone: 'ok', href: '/plan', text: t('progress', { done: plan.doneCount, total: STEPS.length }) })

  return (
    <section aria-labelledby="insights">
      <h2 id="insights" className={styles.sectionLabel}>{t('title')}</h2>
      <ul className={styles.insights}>
        {items.slice(0, 4).map((it, i) => (
          <Reveal as="li" key={it.text} delay={i * 70} className={`${styles.insight} ${styles[`insight_${it.tone}`]}`}>
            {it.href ? <Link href={it.href} className={styles.insightLink}>{it.text}</Link> : <span>{it.text}</span>}
          </Reveal>
        ))}
      </ul>
    </section>
  )
}
