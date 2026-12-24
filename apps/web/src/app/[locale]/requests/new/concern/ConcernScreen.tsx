// Author: Nahid Hasan Rayan (NHR)
'use client'
// Raise a concern through the student's own faculty channel: MJIIT Care (mjiitcare@utm.my) for
// MJIIT, FAI Feedback & Enquiries for FAI. Payung helps the student write a clear, complete email
// and opens it in their own email app. Nothing they write here is sent to or kept by Payung.
import { useState, type FormEvent } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, Mail, Copy, Check, ShieldAlert, Lock, ExternalLink, BellPlus, CircleCheck } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { useStore } from '@/lib/useStore'
import { useToday } from '@/lib/useToday'
import { addCustomReminder } from '@/lib/repo'
import { addWorkingDays, EMERGENCY, telHref } from '@/lib/campus'
import { FACULTY_INFO, facultyOf } from '@/lib/faculty'
import { dayLabel } from '@/lib/format'
import { act } from '@/lib/usage'
import { KINDS, AREAS, composeConcern, type ConcernDraft } from '@/lib/concern'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'
import c from '@/styles/concern.module.css'

const EMPTY: ConcernDraft = { kind: 'complaint', area: 'facilities', title: '', where: '', when: '', what: '', outcome: '', identify: true }

export function ConcernScreen() {
  const t = useTranslations('concern')
  const locale = useLocale()
  const today = useToday()
  const { profile, customReminders } = useStore()
  const faculty = facultyOf(profile?.programme)
  const info = FACULTY_INFO[faculty]
  const care = info.care
  const [d, setD] = useState<ConcernDraft>(EMPTY)
  const [tried, setTried] = useState(false)
  const [opened, setOpened] = useState(false)
  const [copied, setCopied] = useState(false)
  const [sent, setSent] = useState(false)
  const set = <K extends keyof ConcernDraft>(k: K, v: ConcernDraft[K]) => setD((x) => ({ ...x, [k]: v }))

  const errors = { title: d.title.trim().length < 4, what: d.what.trim().length < 20 }
  const valid = !errors.title && !errors.what
  const me = profile ? { name: profile.displayName, matric: profile.matricNo, programme: profile.programme, faculty } : null
  const mail = composeConcern(d, { kind: t(`kinds.${d.kind}`), area: t(`areas.${d.area}`), care: care.name }, me)
  const href = `mailto:${care.email}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`
  const followUp = addWorkingDays(today, 7)
  const note = t('reminderNote', { care: care.name })
  const reminded = customReminders.some((r) => r.date === followUp && r.note === note)

  const check = (e: FormEvent) => { e.preventDefault(); setTried(true) }
  const copy = async () => {
    try { await navigator.clipboard.writeText(`To: ${care.email}\nSubject: ${mail.subject}\n\n${mail.body}`); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* clipboard blocked */ }
  }

  if (sent) {
    return (
      <div className={ws.page}>
        <section className={`${ws.card} ${s.receipt}`} aria-live="polite">
          <span className={s.receiptIcon}><CircleCheck size={28} aria-hidden="true" /></span>
          <h1 className={ws.title}>{t('sent.title')}</h1>
          <p className={ws.lead}>{t('sent.lead', { care: care.name })}</p>
          <div className={ws.actions}>
            <button type="button" className={ws.btn} disabled={reminded} onClick={() => addCustomReminder({ date: followUp, time: '09:00', note })}>
              {reminded ? <Check size={16} aria-hidden="true" /> : <BellPlus size={16} aria-hidden="true" />}
              {reminded ? t('sent.reminded') : t('sent.remind', { date: dayLabel(followUp, locale) })}
            </button>
            <Link href="/home" className={ws.btnPrimary}>{t('sent.home')}</Link>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className={ws.page}>
      <Link href="/requests/new" className={ws.linkBtn}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('back')}</Link>
      <header className={`${ws.headText} ${c.hero}`}>
        <span className={c.kicker}>{care.name}</span>
        <h1 className={ws.title}>{t('title')}</h1>
        <p className={ws.lead}>{t('lead', { care: care.name, faculty: info.short })}</p>
      </header>

      <p className={ws.warn} role="note">
        <ShieldAlert size={18} aria-hidden="true" />
        <span>{t('urgent')} <a href="tel:999" className={ws.linkBtn}>999</a> · <a href={telHref(EMERGENCY.pkuPhone)} className={ws.linkBtn}>{t('pku')} {EMERGENCY.pkuLabel}</a></span>
      </p>

      <form className={`${ws.card} ${c.form}`} onSubmit={check} noValidate>
        <fieldset className={s.field}>
          <legend className={s.label}>{t('kindLabel')}</legend>
          <div className={s.chips}>
            {KINDS.map((k) => <button key={k} type="button" className={s.chip} aria-pressed={d.kind === k} onClick={() => set('kind', k)}>{t(`kinds.${k}`)}</button>)}
          </div>
        </fieldset>

        <fieldset className={s.field}>
          <legend className={s.label}>{t('areaLabel')}</legend>
          <div className={s.chips}>
            {AREAS.map((a) => <button key={a} type="button" className={s.chip} aria-pressed={d.area === a} onClick={() => set('area', a)}>{t(`areas.${a}`)}</button>)}
          </div>
        </fieldset>

        <div className={s.field}>
          <label htmlFor="c-title" className={s.label}>{t('titleLabel')}</label>
          <input id="c-title" className={s.input} maxLength={90} value={d.title} onChange={(e) => set('title', e.target.value)} placeholder={t('titlePlaceholder')}
            aria-invalid={tried && errors.title} />
          {tried && errors.title && <p className={s.error}>{t('titleError')}</p>}
        </div>

        <div className={c.two}>
          <div className={s.field}>
            <label htmlFor="c-where" className={s.label}>{t('whereLabel')} <span className={c.optional}>{t('optional')}</span></label>
            <input id="c-where" className={s.input} maxLength={80} value={d.where} onChange={(e) => set('where', e.target.value)} placeholder={t('wherePlaceholder')} />
          </div>
          <div className={s.field}>
            <label htmlFor="c-when" className={s.label}>{t('whenLabel')} <span className={c.optional}>{t('optional')}</span></label>
            <input id="c-when" type="date" className={s.input} max={today} value={d.when} onChange={(e) => set('when', e.target.value)} />
          </div>
        </div>

        <div className={s.field}>
          <label htmlFor="c-what" className={s.label}>{t('whatLabel')}</label>
          <textarea id="c-what" className={s.textarea} maxLength={1500} value={d.what} onChange={(e) => set('what', e.target.value)} placeholder={t('whatPlaceholder')}
            aria-invalid={tried && errors.what} />
          <span className={s.count}>{d.what.length}/1500</span>
          {tried && errors.what && <p className={s.error}>{t('whatError')}</p>}
        </div>

        <div className={s.field}>
          <label htmlFor="c-outcome" className={s.label}>{t('outcomeLabel')} <span className={c.optional}>{t('optional')}</span></label>
          <textarea id="c-outcome" className={s.textarea} maxLength={600} value={d.outcome} onChange={(e) => set('outcome', e.target.value)} placeholder={t('outcomePlaceholder')} />
        </div>

        <label className={c.check}>
          <input type="checkbox" checked={d.identify} onChange={(e) => set('identify', e.target.checked)} />
          <span><b>{t('identify')}</b><small>{t('identifyHelp')}</small></span>
        </label>

        {!tried || !valid ? (
          <button type="submit" className={ws.btnPrimary}>{t('preview')}</button>
        ) : null}
      </form>

      {tried && valid && (
        <section className={`${ws.card} ${c.preview}`} aria-labelledby="c-preview">
          <h2 id="c-preview" className={ws.cardTitle}>{t('previewTitle')}</h2>
          <dl className={c.mail}>
            <dt>{t('to')}</dt><dd dir="ltr">{care.email}</dd>
            <dt>{t('subject')}</dt><dd>{mail.subject}</dd>
          </dl>
          <pre className={c.body}>{mail.body}</pre>
          <div className={ws.actions}>
            <a href={href} className={ws.btnPrimary} onClick={() => { setOpened(true); act(`concern_${faculty.toLowerCase()}`) }}>
              <Mail size={16} aria-hidden="true" />{t('open', { care: care.name })}
            </a>
            <button type="button" className={ws.btn} onClick={() => void copy()}>
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{copied ? t('copied') : t('copy')}
            </button>
            {care.form && <a href={care.form} target="_blank" rel="noopener noreferrer" className={ws.btn}>{t('form')}<ExternalLink size={16} aria-hidden="true" /></a>}
          </div>
          <p className={ws.note}><Lock size={16} aria-hidden="true" />{t('privacy', { care: care.name })}</p>
          {opened && <button type="button" className={ws.btnPrimary} onClick={() => { setSent(true); window.scrollTo({ top: 0 }) }}>{t('didSend')}</button>}
          <p className={ws.source}>{t('source', { source: care.source })}</p>
        </section>
      )}

      <p className={ws.source}>{t('elsewhere')} <Link href="/requests/new" className={ws.linkBtn}>{t('elsewhereLink')}</Link></p>
    </div>
  )
}
