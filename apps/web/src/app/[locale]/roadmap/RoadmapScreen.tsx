// Author: Nahid Hasan Rayan (NHR)
'use client'
// Roadmap ready: key dates, documents to bring, costs and reminders, plus the summary email.
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { CalendarPlus, Mail, ArrowRight, ExternalLink, Check, Plus, Trash2, MailCheck, Info } from 'lucide-react'
import { addDays, isValidDay } from '@payung/engine'
import { Link } from '@/i18n/navigation'
import { Sheet } from '@/components/Sheet'
import { EmailPreview } from '@/components/workspace/EmailPreview'
import { usePlan } from '@/lib/usePlan'
import { addCustomReminder, removeCustomReminder, setReminderOn } from '@/lib/repo'
import { SOURCES } from '@/lib/renewal'
import { dayLabel } from '@/lib/format'
import { buildEventsIcs, downloadIcs } from '@/lib/ics'
import styles from '@/styles/workspace.module.css'

type SendState = 'idle' | 'sending' | 'sent' | 'signin' | 'failed'
const BRING = ['copies', 'photos', 'verification', 'attendance', 'slip', 'results', 'receipt'] as const

export function RoadmapScreen() {
  const t = useTranslations('roadmap')
  const locale = useLocale()
  const { store, plan, hydrated } = usePlan()
  const [send, setSend] = useState<SendState>('idle')
  const [emailOpen, setEmailOpen] = useState(false)
  const day = (s: string, year = false) => dayLabel(s, locale, { year })

  const expiry = plan?.dates.expiry
  useEffect(() => {
    if (!expiry) return
    const key = `payung-summary:${expiry}`
    try { if (localStorage.getItem(key) === 'sent') { setSend('sent'); return } } catch { /* unavailable */ }
    let cancelled = false
    setSend('sending')
    fetch('/api/v1/me/roadmap-summary', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ expiry, displayName: store.profile?.displayName, locale }),
    })
      .then(async (res) => {
        if (cancelled) return
        if (res.status === 401) return setSend('signin')
        const body = (await res.json().catch(() => null)) as { queued?: boolean } | null
        if (res.ok && body?.queued) {
          try { localStorage.setItem(key, 'sent') } catch { /* unavailable */ }
          setSend('sent')
        } else setSend('failed')
      })
      .catch(() => { if (!cancelled) setSend('failed') })
    return () => { cancelled = true }
    // Send once per expiry; the profile name is read at that moment.
  }, [expiry])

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
  const email = store.profile?.email
  const auto = [
    { id: 'reminder', date: d.reminder, title: t('auto.reminder') },
    { id: 'start', date: d.start, title: t('auto.start') },
    { id: 'target', date: addDays(d.target, -2), title: t('auto.target') },
    { id: 'lastDay', date: addDays(d.lastDay, -3), title: t('auto.lastDay') },
  ]
  const suggestions = [
    { id: 'letters', date: addDays(d.target, -10), note: t('suggest.letters') },
    { id: 'twoDays', date: addDays(d.target, -2), note: t('suggest.twoDays') },
    { id: 'invoice', date: addDays(d.target, 25), note: t('suggest.invoice') },
  ]
  const keyDates = [
    { date: d.reminder, title: t('dates.reminder'), sub: t('dates.reminderSub'), tone: 'mist' },
    { date: d.start, title: t('dates.start'), sub: t('dates.startSub'), tone: 'jade' },
    { date: d.target, title: t('dates.target'), sub: t('dates.targetSub'), tone: 'sun' },
    { date: d.lastDay, title: t('dates.lastDay'), sub: t('dates.lastDaySub'), tone: 'ember' },
    { date: d.expiry, title: t('dates.expiry'), sub: day(d.expiry, true).split(' ').at(-1) ?? '', tone: 'ink' },
  ] as const

  const addAllToCalendar = () => {
    const events = [
      ...keyDates.map((k) => ({ date: k.date, title: `Payung · ${k.title}`, key: `roadmap-${k.tone}` })),
      ...store.customReminders.map((r) => ({ date: r.date, title: `Payung · ${r.note || t('custom.untitled')}`, key: `custom-${r.id}` })),
    ]
    downloadIcs(buildEventsIcs(events, t('calendarNote')), 'payung-renewal.ics')
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.headText}>
          <span className={styles.kicker}>{t('kicker')}</span>
          <h1 className={styles.title}>{t('title')}</h1>
          <EmailStatus state={send} email={email ?? null} />
        </div>
        <div className={`${styles.actions} ${styles.noPrint}`}>
          <button type="button" className={styles.btn} onClick={addAllToCalendar}>
            <CalendarPlus size={16} strokeWidth={2} aria-hidden="true" />
            {t('calendar')}
          </button>
          <button type="button" className={styles.btn} onClick={() => setEmailOpen(true)}>
            <Mail size={16} strokeWidth={2} aria-hidden="true" />
            {t('seeEmail')}
          </button>
          <Link href="/home" className={styles.btnPrimary}>
            {t('dashboard')}
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" className={styles.flip} />
          </Link>
        </div>
      </header>

      {plan.warnings.map((w) => (
        <p key={w.kind} className={styles.bad} role="note">
          <Info size={16} strokeWidth={2} aria-hidden="true" />
          {w.kind === 'insurance_ends_before_target'
            ? t('warn.insurance', { date: day(w.insuranceExpiry, true), target: day(d.target) })
            : w.kind === 'passport_validity_short'
              ? t('warn.passport', { months: w.monthsAtTarget })
              : t('warn.pages', { pages: w.blankPages })}
        </p>
      ))}

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="key-dates">
          <h2 id="key-dates" className={styles.cardTitle}>{t('keyDates')}</h2>
          <ol className={styles.keyDates}>
            {keyDates.map((k) => (
              <li key={k.title} className={styles.keyDate}>
                <span className={`${styles.keyDot} ${styles[`dot_${k.tone}`]}`} aria-hidden="true" />
                <span className={styles.keyDay}>{day(k.date)}</span>
                <span className={styles.keyText}>
                  <span className={styles.keyTitle}>{k.title}</span>
                  <span className={styles.keySub}>{k.sub}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.card} aria-labelledby="costs">
          <h2 id="costs" className={styles.cardTitle}>{t('costs.title')}</h2>
          <ul className={styles.money}>
            <li><span className={styles.rowText}><span className={styles.rowTitle}>{t('costs.admin')}</span><span className={styles.moneyNote}>{t('costs.adminNote')}</span></span><span className={styles.moneyAmount}>RM30</span></li>
            <li><span className={styles.rowText}><span className={styles.rowTitle}>{t('costs.visa')}</span><span className={styles.moneyNote}>{t('costs.visaNote')}</span></span><span className={styles.moneyAmount}>{t('costs.onInvoice')}</span></li>
            <li><span className={styles.rowText}><span className={styles.rowTitle}>{t('costs.insurance')}</span><span className={styles.moneyNote}>{t('costs.insuranceNote')}</span></span><span className={styles.moneyAmount}>{t('costs.onEmgs')}</span></li>
            <li><span className={styles.rowText}><span className={styles.rowTitle}>{t('costs.special')}</span><span className={styles.moneyNote}>{t('costs.specialNote', { date: day(d.lastDay) })}</span></span><span className={styles.moneyAmount}>RM154</span></li>
          </ul>
        </section>

        <section className={styles.card} aria-labelledby="bring">
          <div className={styles.cardHead}>
            <h2 id="bring" className={styles.cardTitle}>{t('bring.title')}</h2>
            <a href={SOURCES.letterForm} target="_blank" rel="noopener noreferrer" className={styles.linkBtn}>
              {t('bring.letters')}
              <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
            </a>
          </div>
          <ul className={styles.rows}>
            {BRING.map((k) => (
              <li key={k} className={styles.row}>
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>{t(`bring.${k}.title`)}</span>
                  <span className={styles.rowMeta}>{t(`bring.${k}.where`)}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className={styles.source}>
            {t('bring.source')} <a href={SOURCES.renewal} target="_blank" rel="noopener noreferrer">{t('bring.sourceName')}</a>. {t('bring.where')}
          </p>
        </section>

        <section className={styles.card} aria-labelledby="reminders">
          <h2 id="reminders" className={styles.cardTitle}>{t('reminders.title')}</h2>
          <p className={styles.cardSub}>{t('reminders.lead')}</p>
          <ul className={styles.rows}>
            {auto.map((r) => {
              const on = !store.remindersOff.includes(r.id)
              return (
                <li key={r.id} className={styles.row}>
                  <span className={styles.rowText}>
                    <span id={`rem-${r.id}`} className={styles.rowTitle}>{r.title}</span>
                    <span className={styles.rowMeta}>{day(r.date)}</span>
                  </span>
                  <button type="button" role="switch" aria-checked={on} aria-labelledby={`rem-${r.id}`} className={styles.switch} onClick={() => setReminderOn(r.id, !on)}>
                    <span className={styles.knob} aria-hidden="true" />
                  </button>
                </li>
              )
            })}
            {store.customReminders.map((r) => (
              <li key={r.id} className={styles.row}>
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>{r.note || t('custom.untitled')}</span>
                  <span className={styles.rowMeta}>{day(r.date)} · {r.time}</span>
                </span>
                <button type="button" className={styles.linkBtn} onClick={() => removeCustomReminder(r.id)} aria-label={t('custom.remove', { note: r.note || t('custom.untitled') })}>
                  <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <div className={styles.chips} role="group" aria-label={t('suggest.label')}>
            {suggestions.map((s) => {
              const added = store.customReminders.some((r) => r.date === s.date && r.note === s.note)
              return (
                <button key={s.id} type="button" className={styles.suggest} aria-pressed={added} disabled={added}
                  onClick={() => addCustomReminder({ date: s.date, time: '09:00', note: s.note })}>
                  {added ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : <Plus size={14} strokeWidth={2.5} aria-hidden="true" />}
                  {day(s.date)} · {s.note}
                </button>
              )
            })}
          </div>
          <CustomReminderForm />
        </section>
      </div>

      <Sheet open={emailOpen} onClose={() => setEmailOpen(false)} title={t('seeEmail')} variant="drawer">
        <EmailPreview dates={d} name={store.profile?.displayName ?? null} email={email ?? null} />
      </Sheet>
    </div>
  )
}

function EmailStatus({ state, email }: { state: SendState; email: string | null }) {
  const t = useTranslations('roadmap')
  if (state === 'sent' && email) return <p className={styles.lead}><MailCheck size={16} aria-hidden="true" /> {t('email.sent')} <strong dir="ltr">{email}</strong>.</p>
  if (state === 'sent') return <p className={styles.lead}>{t('email.sentNoAddress')}</p>
  if (state === 'sending') return <p className={styles.lead} role="status">{t('email.sending')}</p>
  if (state === 'signin') return <p className={styles.lead}>{t('email.signin')} <Link href="/sign-in?mode=signin" className={styles.linkBtn}>{t('email.signinCta')}</Link></p>
  if (state === 'failed') return <p className={styles.lead}>{t('email.failed')}</p>
  return null
}

function CustomReminderForm() {
  const t = useTranslations('roadmap')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('09:00')
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!isValidDay(date) || !/^\d{2}:\d{2}$/.test(time)) return
    addCustomReminder({ date, time, note: note.trim().slice(0, 120) })
    setDate('')
    setNote('')
    setTried(false)
  }
  return (
    <form className={styles.formRow} onSubmit={submit} noValidate aria-label={t('custom.title')}>
      <label className={styles.fieldLabel}>{t('custom.date')}<input type="date" className={styles.input} value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={tried && !isValidDay(date)} /></label>
      <label className={styles.fieldLabel}>{t('custom.time')}<input type="time" className={styles.input} value={time} onChange={(e) => setTime(e.target.value)} /></label>
      <label className={styles.fieldLabel}>{t('custom.note')}<input className={styles.input} maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('custom.placeholder')} /></label>
      <button type="submit" className={styles.btnPrimary}>{t('custom.add')}</button>
    </form>
  )
}
