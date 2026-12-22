// Author: Nahid Hasan Rayan (NHR)
'use client'
// One request: what the student asked, the visit if there is one, replies versus internal notes, and the timeline.
import { useState } from 'react'
import { ArrowLeft, Lock } from 'lucide-react'
import { StatusChip } from '@/components/canopy/Canopy'
import { StaffShell } from '../../StaffShell'
import { CASE_LABEL, CASE_TONE } from '../../QueueScreen'
import { useStaffCase, useStaffAppts, useStaffWrite, StaffError, klTime, type Status } from '../../api'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'
import st from '@/styles/staff.module.css'

const NEXT: Record<string, { to: string; label: string }[]> = {
  open: [{ to: 'in_progress', label: 'Start working on it' }, { to: 'awaiting_student', label: 'Ask the student for information' }],
  triage: [{ to: 'in_progress', label: 'Start working on it' }, { to: 'awaiting_student', label: 'Ask the student for information' }],
  in_progress: [{ to: 'awaiting_student', label: 'Waiting on student' }, { to: 'resolved', label: 'Mark resolved' }],
  awaiting_student: [{ to: 'in_progress', label: 'Back to in progress' }, { to: 'resolved', label: 'Mark resolved' }],
  resolved: [{ to: 'in_progress', label: 'Reopen' }],
  closed: [],
}
const EVENT: Record<string, string> = { opened: 'Request sent', status_changed: 'Status changed', assigned: 'Assigned', message: 'Message', note: 'Internal note' }

function Detail({ id, status }: { id: string; status: Status }) {
  const c = useStaffCase(id, true)
  const appts = useStaffAppts(true)
  const write = useStaffWrite(id)
  const [reply, setReply] = useState('')
  const [visibility, setVisibility] = useState<'student' | 'internal'>('student')
  const [reason, setReason] = useState('')
  const appt = (appts.data ?? []).find((a) => a.caseId === id)
  const error = write.error instanceof StaffError ? write.error.message : write.error ? 'Something went wrong. Try again.' : null

  if (c.isPending) return <p className={ws.cardSub}>Loading…</p>
  if (c.error || !c.data) return <section className={ws.card}><p className={ws.cardSub}>This request is not in your scope or no longer exists.</p></section>
  const k = c.data
  const post = (path: string, body: unknown) => write.mutate({ path, body })
  const mine = k.ownerUserId === status.userId

  return (
    <>
      <a href="/staff" className={ws.linkBtn}><ArrowLeft size={16} aria-hidden="true" />Queue</a>
      <header className={ws.headText}>
        <span className={st.ref}>{k.ref} · {klTime(k.createdAt)}</span>
        <h1 className={ws.title}>{k.subject}</h1>
        {k.student && (k.student.name || k.student.matric) && (
          <p className={st.meta}>From {k.student.name ?? 'a student'}{k.student.matric ? <> · <span dir="ltr">{k.student.matric}</span></> : null}{k.student.faculty ? ` · ${k.student.faculty}` : null}</p>
        )}
        <div className={s.actions}>
          <StatusChip tone={CASE_TONE[k.status] ?? 'neutral'}>{CASE_LABEL[k.status] ?? k.status}</StatusChip>
          {k.sensitivity === 'restricted' && <StatusChip tone="late">Restricted</StatusChip>}
          <span className={st.meta}>{mine ? 'Assigned to you' : k.ownerUserId ? 'Assigned to a colleague' : 'Not assigned'}</span>
        </div>
      </header>
      {error && <p className={s.error} role="alert">{error}</p>}

      <div className={st.grid}>
        <section className={ws.card} aria-labelledby="thread">
          <h2 id="thread" className={ws.cardTitle}>Conversation</h2>
          <ul className={s.thread}>
            {k.messages.map((m) => (
              <li key={m.id} className={`${s.bubble} ${m.senderRole === 'student' ? s.theirs : s.mine} ${m.visibility === 'internal' ? st.internal : ''}`}>
                <span className={st.meta}>{m.visibility === 'internal' ? 'Internal note' : m.senderRole === 'student' ? 'Student' : 'Staff'} · {klTime(m.at)}</span>
                <p>{m.body}</p>
              </li>
            ))}
          </ul>
          <form className={s.field} onSubmit={(e) => { e.preventDefault(); if (reply.trim()) post(`/api/v1/staff/cases/${id}/messages`, { body: reply.trim(), visibility }); setReply('') }}>
            <div className={st.visibility} role="group" aria-label="Who sees this">
              <button type="button" className={st.tab} aria-pressed={visibility === 'student'} onClick={() => setVisibility('student')}>Reply to student</button>
              <button type="button" className={st.tab} aria-pressed={visibility === 'internal'} onClick={() => setVisibility('internal')}><Lock size={14} aria-hidden="true" /> Internal note</button>
            </div>
            <label htmlFor="r" className="sr-only">Message</label>
            <textarea id="r" className={`${s.textarea} ${visibility === 'internal' ? st.internal : ''}`} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)}
              placeholder={visibility === 'internal' ? 'Only your team sees this.' : 'The student gets this here and by email.'} />
            <button className={ws.btnPrimary} disabled={!reply.trim() || write.isPending}>{visibility === 'internal' ? 'Save note' : 'Send reply'}</button>
          </form>
        </section>

        <div className={s.field}>
          {appt && (
            <section className={ws.card} aria-labelledby="visit">
              <h2 id="visit" className={ws.cardTitle}>Visit</h2>
              <p className={ws.cardSub}>{appt.typeTitle} · {appt.topic}</p>
              <p className={ws.lead}>{appt.startsAt ? klTime(appt.startsAt) : 'No time chosen. Offer one in a reply, then confirm.'}</p>
              <StatusChip tone={appt.status === 'confirmed' ? 'ok' : appt.status === 'requested' ? 'soon' : 'neutral'}>{appt.status}</StatusChip>
              <label htmlFor="why" className={s.label}>Reason (shown to the student when declining)</label>
              <input id="why" className={s.input} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className={s.actions}>
                {appt.status === 'requested' && <>
                  <button type="button" className={ws.btnPrimary} disabled={write.isPending} onClick={() => post(`/api/v1/staff/appointments/${appt.id}/action`, { action: 'confirm', expectedVersion: appt.version })}>Confirm visit</button>
                  <button type="button" className={ws.btn} disabled={write.isPending || !reason.trim()} onClick={() => post(`/api/v1/staff/appointments/${appt.id}/action`, { action: 'decline', expectedVersion: appt.version, reason: reason.trim() })}>Decline</button>
                </>}
                {appt.status === 'confirmed' && <>
                  <button type="button" className={ws.btnPrimary} disabled={write.isPending} onClick={() => post(`/api/v1/staff/appointments/${appt.id}/action`, { action: 'complete', expectedVersion: appt.version })}>Mark visited</button>
                  <button type="button" className={ws.btn} disabled={write.isPending} onClick={() => post(`/api/v1/staff/appointments/${appt.id}/action`, { action: 'no_show', expectedVersion: appt.version })}>No show</button>
                </>}
              </div>
            </section>
          )}

          <section className={ws.card} aria-labelledby="actions">
            <h2 id="actions" className={ws.cardTitle}>Actions</h2>
            <div className={s.actions}>
              {!mine && <button type="button" className={ws.btnPrimary} disabled={write.isPending} onClick={() => post(`/api/v1/staff/cases/${id}/assign`, { assigneeId: status.userId, expectedVersion: k.version })}>Assign to me</button>}
              {mine && <button type="button" className={ws.btn} disabled={write.isPending} onClick={() => post(`/api/v1/staff/cases/${id}/assign`, { assigneeId: null, expectedVersion: k.version })}>Hand back to queue</button>}
              {(NEXT[k.status] ?? []).map((n) => (
                <button key={n.to} type="button" className={ws.btn} disabled={write.isPending} onClick={() => post(`/api/v1/staff/cases/${id}/transition`, { to: n.to, expectedVersion: k.version })}>{n.label}</button>
              ))}
            </div>
          </section>

          <section className={ws.card} aria-labelledby="tl">
            <h2 id="tl" className={ws.cardTitle}>Timeline</h2>
            <ol className={s.timeline}>
              {k.events.map((e, i) => (
                <li key={i}><span>{EVENT[e.eventType] ?? e.eventType}{e.to ? `: ${CASE_LABEL[e.to] ?? e.to}` : ''}{e.reason ? ` · ${e.reason}` : ''}<small>{klTime(e.at)}</small></span></li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  )
}

export function CaseScreen({ id }: { id: string }) {
  return <StaffShell>{(status) => <Detail id={id} status={status} />}</StaffShell>
}
