// Author: Nahid Hasan Rayan (NHR)
'use client'
// Verification letters through the student's own faculty. MJIIT: the official MJIIT Google Form;
// Payung prepares the answers, opens the form, then tracks the three working days. FAI: an email
// to the FAI undergraduate academic office, prepared with the same details (FAI publishes no
// processing time, so the check-back date is a suggestion). Payung never asks for the passport number.
import { Fragment, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft, ExternalLink, Copy, Check, CircleCheck, Lock, BellPlus, Mail } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { StatusChip } from '@/components/canopy/Canopy'
import { useStore } from '@/lib/useStore'
import { useToday } from '@/lib/useToday'
import { addCustomReminder } from '@/lib/repo'
import { addWorkingDays } from '@/lib/campus'
import { FACULTY_INFO, facultyOf, letterMail } from '@/lib/faculty'
import { dayLabel } from '@/lib/format'
import { useOpenCase, newKey, errorKey } from '@/lib/requests'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

const LETTERS = ['status', 'attendance'] as const

const PURPOSES = ['bank', 'visa', 'scholarship', 'job', 'other'] as const
const STEPS = ['letter', 'recipient', 'details', 'form'] as const

export function LetterScreen() {
  const t = useTranslations('letter')
  const tp = useTranslations('onboard.programmes')
  const locale = useLocale()
  const today = useToday()
  const { profile, customReminders } = useStore()
  const [step, setStep] = useState(0)
  const [letters, setLetters] = useState<string[]>(['status', 'attendance'])
  const [purpose, setPurpose] = useState<(typeof PURPOSES)[number] | null>(null)
  const [org, setOrg] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [opened, setOpened] = useState(false)
  const [done, setDone] = useState<{ ref: string; ready: string } | null>(null)
  const [key] = useState(newKey)
  const open = useOpenCase()
  const faculty = facultyOf(profile?.programme)
  const route = FACULTY_INFO[faculty].letters

  const current = STEPS[step]!
  const toggle = (l: string) => setLetters((x) => (x.includes(l) ? x.filter((y) => y !== l) : [...x, l]))
  const fields: [string, string][] = [
    [t('fields.name'), profile?.displayName ?? ''],
    [t('fields.matric'), profile?.matricNo ?? ''],
    [t('fields.programme'), profile ? `${profile.programme} ${tp(profile.programme)}` : ''],
    [t('fields.email'), profile?.email ?? ''],
    [t('fields.phone'), phone],
    [t('fields.letters'), letters.map((l) => t(`letters.${l}`)).join(', ')],
    [t('fields.purpose'), purpose ? t(`purposes.${purpose}`) : ''],
    [t('fields.org'), org],
    [t('fields.address'), address],
  ]

  const copy = async (label: string, value: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(label); setTimeout(() => setCopied(null), 1500) } catch { /* clipboard blocked */ }
  }
  const finish = () => {
    const ready = addWorkingDays(today, faculty === 'MJIIT' ? 3 : 5)
    const body = [
      `${t('fields.letters')}: ${fields[5]![1]}`, `${t('fields.purpose')}: ${fields[6]![1]}`, `${t('fields.org')}: ${org}`, `${t('fields.address')}: ${address}`,
      '', `Name: ${profile?.displayName ?? ''}`, `Matric: ${profile?.matricNo ?? ''}`, `Programme: ${profile?.programme ?? ''}`, `Faculty: ${faculty}`, t('submittedNote'),
    ].join('\n')
    open.mutate(
      { type: 'service_request', routeTo: 'utm_staff', category: 'verification_letter', subject: t('subject', { letters: fields[5]![1] }).slice(0, 120), body, idempotencyKey: key },
      { onSuccess: (r) => setDone({ ref: r.ref, ready }) },
    )
  }

  const canNext = current === 'letter' ? letters.length > 0 && Boolean(purpose)
    : current === 'recipient' ? org.trim().length > 1 && address.trim().length > 4
    : current === 'details' ? Boolean(profile) && /^[+\d][\d\s-]{6,}$/.test(phone.trim())
    : true

  if (done) {
    const note = t('reminderNote')
    const added = customReminders.some((r) => r.date === done.ready && r.note === note)
    return (
      <div className={ws.page}>
        <section className={`${ws.card} ${s.receipt}`}>
          <span className={s.receiptIcon}><CircleCheck size={28} aria-hidden="true" /></span>
          <h1 className={ws.title}>{t('done.title')}</h1>
          <span className={s.ref} dir="ltr">{done.ref}</span>
          <StatusChip tone="info">{t('done.chip')}</StatusChip>
          <p className={ws.lead}>{t('done.ready', { date: dayLabel(done.ready, locale) })}</p>
          <div className={ws.actions}>
            <button type="button" className={ws.btn} disabled={added} onClick={() => addCustomReminder({ date: done.ready, time: '09:00', note })}>
              {added ? <Check size={16} aria-hidden="true" /> : <BellPlus size={16} aria-hidden="true" />}{added ? t('done.reminded') : t('done.remind')}
            </button>
            <Link href="/requests" className={ws.btnPrimary}>{t('done.all')}</Link>
          </div>
          <p className={ws.source}>{t('done.holidays')}</p>
        </section>
      </div>
    )
  }

  return (
    <div className={ws.page}>
      {step > 0
        ? <button type="button" className={ws.linkBtn} onClick={() => setStep(step - 1)}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('back')}</button>
        : <Link href="/requests/new" className={ws.linkBtn}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('back')}</Link>}
      <header className={ws.headText}>
        <span className={s.stepLabel}>{t('stepOf', { n: step + 1, total: STEPS.length })}</span>
        <div className={s.stepper} aria-hidden="true">{STEPS.map((x, i) => <span key={x} className={i <= step ? s.on : undefined} />)}</div>
        <h1 className={ws.title}>{t(`titles.${current}`)}</h1>
        <p className={ws.lead}>{t(`leads.${current}`)}</p>
      </header>

      {current === 'letter' && (
        <section className={ws.card}>
          <fieldset className={s.field}>
            <legend className={s.label}>{t('whichLetters')}</legend>
            <div className={s.chips}>
              {LETTERS.map((l) => <button key={l} type="button" className={s.chip} aria-pressed={letters.includes(l)} onClick={() => toggle(l)}>{t(`letters.${l}`)}</button>)}
            </div>
          </fieldset>
          <fieldset className={s.field}>
            <legend className={s.label}>{t('purposeLabel')}</legend>
            <div className={s.chips}>
              {PURPOSES.map((p) => <button key={p} type="button" className={s.chip} aria-pressed={purpose === p} onClick={() => setPurpose(p)}>{t(`purposes.${p}`)}</button>)}
            </div>
          </fieldset>
        </section>
      )}

      {current === 'recipient' && (
        <section className={ws.card}>
          <div className={s.field}>
            <label htmlFor="org" className={s.label}>{t('fields.org')}</label>
            <input id="org" className={s.input} maxLength={120} value={org} onChange={(e) => setOrg(e.target.value)} placeholder={t('orgPlaceholder')} />
          </div>
          <div className={s.field}>
            <label htmlFor="addr" className={s.label}>{t('fields.address')}</label>
            <textarea id="addr" className={s.textarea} maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} />
            <p className={s.help}>{t('addressHelp')}</p>
          </div>
        </section>
      )}

      {current === 'details' && (
        <section className={ws.card}>
          {!profile ? <p className={ws.warn}>{t('noProfile')} <Link href="/welcome/about" className={ws.linkBtn}>{t('finish')}</Link></p> : (
            <dl className={s.hours}>
              {fields.slice(0, 4).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd dir="auto">{v || '—'}</dd></Fragment>)}
            </dl>
          )}
          <div className={s.field}>
            <label htmlFor="phone" className={s.label}>{t('fields.phone')}</label>
            <input id="phone" className={s.input} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+60 1X-XXX XXXX" dir="ltr" />
          </div>
          <p className={ws.note}><Lock size={16} aria-hidden="true" />{t('passportNote')}</p>
        </section>
      )}

      {current === 'form' && (
        <section className={ws.card}>
          {route.kind === 'form' ? (
            <a href={route.url} target="_blank" rel="noopener noreferrer" className={ws.btnPrimary} onClick={() => setOpened(true)}>
              {t('openForm')}<ExternalLink size={16} aria-hidden="true" />
            </a>
          ) : (
            <a href={letterMail(route.email, t('subject', { letters: fields[5]![1] }), fields)} className={ws.btnPrimary} onClick={() => setOpened(true)}>
              {t('openForm')}<Mail size={16} aria-hidden="true" />
            </a>
          )}
          <p className={ws.cardSub}>{t('copyHelp')}</p>
          <ul className={s.links}>
            {fields.filter(([, v]) => v).map(([k, v]) => (
              <li key={k} className={s.link}>
                <span className={s.linkText}><span className={s.linkSub}>{k}</span><span className={s.linkTitle} dir="auto">{v}</span></span>
                <button type="button" className={ws.btn} onClick={() => void copy(k, v)} aria-label={t('copy', { field: k })}>
                  {copied === k ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
          {open.error && <p className={s.error} role="alert">{t(`errors.${errorKey(open.error)}`)}</p>}
          <button type="button" className={ws.btnPrimary} disabled={!opened || open.isPending} aria-busy={open.isPending} onClick={finish}>{t('submitted')}</button>
          {!opened && <p className={s.help}>{t('openFirst')}</p>}
        </section>
      )}

      {current !== 'form' && (
        <div className={ws.actions}>
          <button type="button" className={ws.btnPrimary} disabled={!canNext} onClick={() => setStep(step + 1)}>{t('next')}</button>
        </div>
      )}
    </div>
  )
}
