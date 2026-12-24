// Author: Nahid Hasan Rayan (NHR)
'use client'
// New request: visit UTM International, talk to an International Student Society representative,
// ask in writing, or request a verification letter. The student sees exactly what is shared before sending.
import { act } from '@/lib/usage'
import { useEffect, useMemo, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Building2, Users, MessageSquareText, FileText, ChevronRight, ArrowLeft, CircleCheck, Lock, MessageSquareWarning } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { FEATURES } from '@/lib/features'
import { StatusChip } from '@/components/canopy/Canopy'
import { useStore } from '@/lib/useStore'
import { useAppointmentTypes, useSlots, useOpenCase, useBook, newKey, sharedLines, errorKey, type Slot } from '@/lib/requests'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

type Kind = 'visit' | 'society' | 'question'
const TOPICS: Record<Kind, string[]> = {
  visit: ['renewal', 'passportCollect', 'insurance', 'bankLetter', 'otherVisa'],
  society: ['settling', 'accommodation', 'campusLife', 'other'],
  question: ['visa', 'academic', 'accommodation', 'other'],
}
const LANGS = ['any', 'en', 'ms', 'ar', 'zh', 'bn', 'ur', 'id'] as const
const WINDOWS = ['morning', 'afternoon', 'any'] as const

export function NewRequestScreen() {
  const t = useTranslations('newRequest')
  const locale = useLocale()
  const { profile } = useStore()
  const [kind, setKind] = useState<Kind | null>(null)
  const [step, setStep] = useState(0)
  const [topic, setTopic] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [lang, setLang] = useState<(typeof LANGS)[number]>('any')
  const [mode, setMode] = useState<'online' | 'campus'>('online')
  const [slot, setSlot] = useState<Slot | null>(null)
  const [window_, setWindow] = useState<(typeof WINDOWS)[number]>('any')
  const [day, setDay] = useState<string | null>(null)
  const [done, setDone] = useState<{ ref: string } | null>(null)
  const [key] = useState(newKey)

  // Ask NHR hands a question over as ?ask=…; it opens the written-question path, still unsent.
  useEffect(() => {
    const ask = new URLSearchParams(window.location.search).get('ask')
    if (ask) { setKind('question'); setMessage(ask.slice(0, 1000)); setStep(1) }
  }, [])

  const types = useAppointmentTypes()
  const type = kind === 'visit' || kind === 'society'
    ? (types.data ?? []).find((x) => x.destinationRole === (kind === 'visit' ? 'utm_staff' : 'iss')) ?? null
    : null
  const slots = useSlots(type?.id ?? null)
  const open = useOpenCase()
  const book = useBook()
  const busy = open.isPending || book.isPending
  const err = open.error ?? book.error

  const fmtDay = (d: string) => new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(d))
  const fmtTime = (d: string) => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(d))
  const klDay = (iso: string) => new Date(new Date(iso).getTime() + 8 * 3_600_000).toISOString().slice(0, 10)

  const byDay = useMemo(() => {
    const m = new Map<string, Slot[]>()
    for (const sl of slots.data ?? []) {
      const d = klDay(sl.startsAt)
      if (!m.has(d)) m.set(d, [])
      m.get(d)!.push(sl)
    }
    return [...m.entries()].slice(0, 5)
  }, [slots.data])
  const hasSlots = byDay.length > 0
  const scheduled = kind === 'visit' || kind === 'society'
  const steps = scheduled ? ['what', 'details', 'time', 'send'] : ['what', 'details', 'send']
  const current = steps[step]

  const topicLabel = topic && kind ? t(`topics.${kind}.${topic}`) : ''
  const lines = [
    `${t('summary.topic')}: ${topicLabel}`,
    ...(kind === 'society' ? [`${t('summary.language')}: ${t(`langs.${lang}`)}`, `${t('summary.mode')}: ${t(`modes.${mode}`)}`] : []),
    ...(scheduled ? [`${t('summary.time')}: ${slot ? `${fmtDay(slot.startsAt)} ${fmtTime(slot.startsAt)}` : t(`windows.${window_}`)}`] : []),
    ...(message.trim() ? [`${t('summary.message')}: ${message.trim()}`] : []),
    '',
    ...sharedLines(profile),
  ]
  const preview = lines.join('\n')

  const canNext = current === 'what' ? Boolean(kind)
    : current === 'details' ? Boolean(topic) && (kind !== 'question' || message.trim().length >= 10)
    : current === 'time' ? Boolean(slot) || !hasSlots
    : true

  const submit = () => {
    act(`request_${kind ?? 'sent'}`)
    if (!kind || !topic) return
    const subject = `${t(`subjectPrefix.${kind}`)}: ${topicLabel}`.slice(0, 120)
    const onSuccess = (r: { ref: string }) => setDone({ ref: r.ref })
    if (scheduled && type && slot) {
      book.mutate({ appointmentTypeId: type.id, slotId: slot.id, topic: topicLabel.slice(0, 120), summary: preview.slice(0, 500), idempotencyKey: key }, { onSuccess })
      return
    }
    const routeTo = kind === 'society' || (kind === 'question' && topic === 'accommodation') ? 'iss' : 'utm_staff'
    const category = kind === 'visit' ? 'visit_request' : kind === 'society' ? 'society_chat' : topic === 'academic' ? 'academic' : topic
    open.mutate({ type: 'enquiry', routeTo, category, subject, body: preview.slice(0, 2000), idempotencyKey: key }, { onSuccess })
  }

  if (done) {
    return (
      <div className={ws.page}>
        <section className={`${ws.card} ${s.receipt}`} aria-live="polite">
          <span className={s.receiptIcon}><CircleCheck size={28} aria-hidden="true" /></span>
          <h1 className={ws.title}>{t('receipt.title')}</h1>
          <span className={s.ref} dir="ltr">{done.ref}</span>
          <StatusChip tone="info">{t('receipt.requested')}</StatusChip>
          <p className={ws.lead}>{t(`receipt.next.${kind}`)}</p>
          <div className={ws.actions}>
            <Link href="/requests" className={ws.btnPrimary}>{t('receipt.all')}</Link>
            <Link href="/home" className={ws.btn}>{t('receipt.home')}</Link>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className={ws.page}>
      {step > 0
        ? <button type="button" className={ws.linkBtn} onClick={() => setStep(step - 1)}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('back')}</button>
        : <Link href="/requests" className={ws.linkBtn}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('toRequests')}</Link>}
      <header className={ws.headText}>
        <span className={s.stepLabel}>{t('stepOf', { n: step + 1, total: steps.length })}</span>
        <div className={s.stepper} aria-hidden="true">{steps.map((x, i) => <span key={x} className={i <= step ? s.on : undefined} />)}</div>
        <h1 className={ws.title}>{t(`titles.${current}`)}</h1>
      </header>

      {current === 'what' && (
        <div className={s.choices}>
          {([['visit', Building2], ['society', Users], ['question', MessageSquareText]] as const).filter(([k]) => k !== 'visit' || FEATURES.officeVisits).map(([k, Icon]) => (
            <button key={k} type="button" className={s.choice} aria-pressed={kind === k} onClick={() => { setKind(k); setTopic(null); setSlot(null); setStep(1) }}>
              <span className={s.choiceIcon}><Icon size={22} strokeWidth={1.75} aria-hidden="true" /></span>
              <span className={s.choiceTitle}>{t(`kinds.${k}.title`)}</span>
              <ChevronRight size={18} aria-hidden="true" className={s.chev} />
              <span className={s.choiceSub}>{t(`kinds.${k}.sub`)}</span>
            </button>
          ))}
          <Link href="/requests/new/letter" className={s.choice}>
            <span className={s.choiceIcon}><FileText size={22} strokeWidth={1.75} aria-hidden="true" /></span>
            <span className={s.choiceTitle}>{t('kinds.letter.title')}</span>
            <ChevronRight size={18} aria-hidden="true" className={s.chev} />
            <span className={s.choiceSub}>{t('kinds.letter.sub')}</span>
          </Link>
          <Link href="/requests/new/concern" className={s.choice}>
            <span className={s.choiceIcon}><MessageSquareWarning size={22} strokeWidth={1.75} aria-hidden="true" /></span>
            <span className={s.choiceTitle}>{t('kinds.concern.title')}</span>
            <ChevronRight size={18} aria-hidden="true" className={s.chev} />
            <span className={s.choiceSub}>{t('kinds.concern.sub')}</span>
          </Link>
        </div>
      )}

      {current === 'details' && kind && (
        <section className={ws.card}>
          <fieldset className={s.field}>
            <legend className={s.label}>{t('topicLabel')}</legend>
            <div className={s.chips}>
              {TOPICS[kind].map((x) => <button key={x} type="button" className={s.chip} aria-pressed={topic === x} onClick={() => setTopic(x)}>{t(`topics.${kind}.${x}`)}</button>)}
            </div>
          </fieldset>
          {kind === 'society' && (
            <>
              <fieldset className={s.field}>
                <legend className={s.label}>{t('langLabel')}</legend>
                <div className={s.chips}>
                  {LANGS.map((x) => <button key={x} type="button" className={s.chip} aria-pressed={lang === x} onClick={() => setLang(x)}>{t(`langs.${x}`)}</button>)}
                </div>
              </fieldset>
              <fieldset className={s.field}>
                <legend className={s.label}>{t('modeLabel')}</legend>
                <div className={s.chips}>
                  {(['online', 'campus'] as const).map((x) => <button key={x} type="button" className={s.chip} aria-pressed={mode === x} onClick={() => setMode(x)}>{t(`modes.${x}`)}</button>)}
                </div>
              </fieldset>
            </>
          )}
          <div className={s.field}>
            <label htmlFor="msg" className={s.label}>{kind === 'question' ? t('questionLabel') : t('messageLabel')}</label>
            <textarea id="msg" className={s.textarea} maxLength={1200} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t(`placeholders.${kind}`)} />
            <span className={s.count}>{message.length}/1200</span>
            {kind === 'question' && <p className={s.help}>{t('questionHelp')}</p>}
          </div>
        </section>
      )}

      {current === 'time' && (
        <section className={ws.card}>
          <p className={ws.cardSub}>{t(kind === 'visit' ? 'time.visitLength' : 'time.chatLength')}</p>
          {slots.isLoading || types.isLoading ? <p role="status" className={ws.cardSub}>{t('loading')}</p> : hasSlots ? (
            <>
              <div className={s.days} role="group" aria-label={t('time.day')}>
                {byDay.map(([d]) => (
                  <button key={d} type="button" className={s.day} aria-pressed={(day ?? byDay[0]![0]) === d} onClick={() => { setDay(d); setSlot(null) }}>
                    <small>{fmtDay(`${d}T04:00:00Z`).split(' ')[0]}</small><b>{Number(d.slice(8))}</b>
                  </button>
                ))}
              </div>
              <div className={s.chips} role="group" aria-label={t('time.slot')}>
                {(byDay.find(([d]) => d === (day ?? byDay[0]![0]))?.[1] ?? []).map((sl) => (
                  <button key={sl.id} type="button" className={s.chip} aria-pressed={slot?.id === sl.id} disabled={sl.placesLeft <= 0} onClick={() => setSlot(sl)}>
                    {fmtTime(sl.startsAt)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className={ws.warn}>{t('time.none')}</p>
              <fieldset className={s.field}>
                <legend className={s.label}>{t('time.prefer')}</legend>
                <div className={s.chips}>
                  {WINDOWS.map((x) => <button key={x} type="button" className={s.chip} aria-pressed={window_ === x} onClick={() => setWindow(x)}>{t(`windows.${x}`)}</button>)}
                </div>
              </fieldset>
            </>
          )}
        </section>
      )}

      {current === 'send' && (
        <section className={ws.card}>
          <p className={ws.cardSub}>{t(kind === 'society' ? 'send.toSociety' : 'send.toUtmi')}</p>
          <pre className={s.preview}>{preview}</pre>
          <p className={ws.note}><Lock size={16} aria-hidden="true" />{t('send.only')}</p>
          {!profile && <p className={ws.warn}>{t('send.noProfile')}</p>}
          {err && <p className={s.error} role="alert">{t(`errors.${errorKey(err)}`)}</p>}
        </section>
      )}

      {current !== 'what' && (
        <div className={ws.actions}>
          {current === 'send'
            ? <button type="button" className={ws.btnPrimary} onClick={submit} disabled={busy} aria-busy={busy}>{t('send.cta')}</button>
            : <button type="button" className={ws.btnPrimary} onClick={() => setStep(step + 1)} disabled={!canNext}>{t('next')}</button>}
        </div>
      )}
    </div>
  )
}
