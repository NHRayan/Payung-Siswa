// Author: Nahid Hasan Rayan (NHR)
'use client'
// One request: status, what happens next, the timeline and the message thread.
import { useState, type FormEvent } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft, Send, CalendarPlus } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { StatusChip } from '@/components/canopy/Canopy'
import { useCase, useAppointments, useReply, useCancelAppointment, kindOf, shownStatus, STATUS_TONE, errorKey } from '@/lib/requests'
import { buildEventsIcs, downloadIcs } from '@/lib/ics'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

export function RequestDetailScreen({ id }: { id: string }) {
  const t = useTranslations('requests')
  const locale = useLocale()
  const q = useCase(id)
  const appts = useAppointments()
  const reply = useReply(id)
  const cancel = useCancelAppointment()
  const [text, setText] = useState('')
  const when = (iso: string) => new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(iso))

  if (q.isLoading) return <div className={ws.page}><p className={ws.cardSub} role="status">{t('loading')}</p></div>
  if (q.error || !q.data) {
    return (
      <div className={ws.page}>
        <Link href="/requests" className={ws.linkBtn}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('back')}</Link>
        <div className={s.empty}><p>{t(`errors.${errorKey(q.error)}`)}</p></div>
      </div>
    )
  }

  const c = q.data
  const kind = kindOf(c)
  const appt = (appts.data ?? []).find((a) => a.ref === c.ref)
  const st = shownStatus(c.status, appt)
  const open = !['done', 'declined', 'cancelled'].includes(st)

  const send = (e: FormEvent) => {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    reply.mutate(body, { onSuccess: () => setText('') })
  }

  return (
    <div className={ws.page}>
      <Link href="/requests" className={ws.linkBtn}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('back')}</Link>
      <header className={ws.headText}>
        <span className={`${s.mono} ${ws.muted}`} dir="ltr">{c.ref}</span>
        <h1 className={ws.title}>{c.subject}</h1>
        <div><StatusChip tone={STATUS_TONE[st]}>{t(`status.${st}`)}</StatusChip></div>
      </header>

      <p className={s.next}>{t(`next.${kind}.${st}`)}</p>

      <div className={ws.grid}>
        <section className={ws.card} aria-labelledby="thread">
          <h2 id="thread" className={ws.cardTitle}>{t('messages')}</h2>
          {c.messages.length === 0 ? <p className={ws.cardSub}>{t('noMessages')}</p> : (
            <div className={s.thread}>
              {c.messages.map((m) => (
                <p key={m.id} className={`${s.bubble} ${m.senderRole === 'student' ? s.mine : s.theirs}`}>
                  {m.body}
                  <small>{m.senderRole === 'student' ? t('you') : t('office')} · {when(m.at)}</small>
                </p>
              ))}
            </div>
          )}
          {open && (
            <form onSubmit={send} className={s.field}>
              <label htmlFor="reply" className="sr-only">{t('replyLabel')}</label>
              <textarea id="reply" className={s.textarea} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('replyPlaceholder')} />
              {reply.error && <p className={s.error} role="alert">{t(`errors.${errorKey(reply.error)}`)}</p>}
              <button type="submit" className={ws.btnPrimary} disabled={!text.trim() || reply.isPending} aria-busy={reply.isPending}>
                <Send size={16} aria-hidden="true" />{t('send')}
              </button>
            </form>
          )}
        </section>

        <div className={ws.page}>
          {appt && (
            <section className={ws.card} aria-labelledby="visit">
              <h2 id="visit" className={ws.cardTitle}>{t('visit')}</h2>
              <p className={ws.lead}>{appt.startsAt ? when(appt.startsAt) : t('timeToConfirm')}</p>
              <div className={ws.actions}>
                {appt.startsAt && appt.status === 'confirmed' && (
                  <button type="button" className={ws.btn} onClick={() => downloadIcs(buildEventsIcs([{ date: appt.startsAt!.slice(0, 10), title: `${appt.typeTitle} (${c.ref})`, key: c.ref }], t('calendarNote')), `payung-${c.ref}.ics`)}>
                    <CalendarPlus size={16} aria-hidden="true" />{t('addCalendar')}
                  </button>
                )}
                {(appt.status === 'requested' || appt.status === 'confirmed') && (
                  <button type="button" className={ws.btn} disabled={cancel.isPending} onClick={() => { if (window.confirm(t('cancelConfirm'))) cancel.mutate({ id: appt.id, expectedVersion: appt.version }) }}>
                    {t('cancel')}
                  </button>
                )}
              </div>
              {cancel.error && <p className={s.error} role="alert">{t(`errors.${errorKey(cancel.error)}`)}</p>}
            </section>
          )}
          <section className={ws.card} aria-labelledby="timeline">
            <h2 id="timeline" className={ws.cardTitle}>{t('timeline')}</h2>
            <ol className={s.timeline}>
              <li><span>{t('event.opened')}<small>{when(c.createdAt)}</small></span></li>
              {c.events.filter((e) => e.to).map((e, i) => (
                <li key={i}><span>{t('event.status', { status: t(`caseStatus.${e.to}`) })}<small>{when(e.at)}</small></span></li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  )
}
