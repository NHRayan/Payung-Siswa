// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import styles from '@/styles/portal.module.css'

type Office = 'utm' | 'iss'
type Topic = 'pass_renewal' | 'document_check' | 'office_general' | 'settling_in' | 'accommodation' | 'campus_navigation'
type Mode = 'in_person' | 'online' | 'phone'
type TimeWindow = 'any' | 'morning' | 'afternoon'
type LocalRequest = {
  reference: string
  office: Office
  topic: Topic
  mode: Mode
  time: TimeWindow
  note: string
  createdAt: string
}

const STORAGE_KEY = 'payung-local-appointment-requests-v1'
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function isLocalRequest(value: unknown): value is LocalRequest {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return typeof item.reference === 'string'
    && typeof item.createdAt === 'string'
    && Number.isFinite(Date.parse(item.createdAt))
    && (item.office === 'utm' || item.office === 'iss')
    && ['pass_renewal', 'document_check', 'office_general', 'settling_in', 'accommodation', 'campus_navigation'].includes(String(item.topic))
    && ['in_person', 'online', 'phone'].includes(String(item.mode))
    && ['any', 'morning', 'afternoon'].includes(String(item.time))
    && typeof item.note === 'string'
}

function makeReference(): string {
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  return `PS-${Array.from(bytes, (value) => ALPHABET[value % ALPHABET.length]).join('')}`
}

export function AppointmentsScreen() {
  const t = useTranslations('portal.appointments')
  const locale = useLocale()
  const [requests, setRequests] = useState<LocalRequest[]>([])
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [office, setOffice] = useState<Office>('utm')
  const [topic, setTopic] = useState<Topic>('pass_renewal')
  const [mode, setMode] = useState<Mode>('in_person')
  const [time, setTime] = useState<TimeWindow>('any')
  const [note, setNote] = useState('')
  const [lastReference, setLastReference] = useState<string | null>(null)
  const [storageError, setStorageError] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as LocalRequest[]
        if (Array.isArray(parsed)) setRequests(parsed.filter(isLocalRequest))
      }
    } catch {
      setRequests([])
    }
    setReady(true)
  }, [])

  const topics: Array<{ value: Topic; label: string }> = office === 'utm'
    ? [
        { value: 'pass_renewal', label: t('topicPassRenewal') },
        { value: 'document_check', label: t('topicDocumentCheck') },
        { value: 'office_general', label: t('topicGeneral') },
      ]
    : [
        { value: 'settling_in', label: t('topicSettlingIn') },
        { value: 'accommodation', label: t('topicAccommodation') },
        { value: 'campus_navigation', label: t('topicCampusNavigation') },
      ]

  const officeLabel = office === 'utm' ? t('officeUtm') : t('officeIss')
  const topicLabel = topics.find((item) => item.value === topic)?.label ?? t('topicGeneral')
  const modeLabel = mode === 'in_person' ? t('modeInPerson') : mode === 'online' ? t('modeOnline') : t('modePhone')
  const timeLabel = time === 'any' ? t('timeAny') : time === 'morning' ? t('timeMorning') : t('timeAfternoon')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!ready) return
    const item: LocalRequest = {
      reference: makeReference(),
      office,
      topic,
      mode,
      time,
      note: note.trim(),
      createdAt: new Date().toISOString(),
    }
    const next = [item, ...requests]
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      setStorageError(true)
      return
    }
    setRequests(next)
    setStorageError(false)
    setLastReference(item.reference)
    setOpen(false)
    setStep(0)
    setNote('')
  }

  const removeDraft = (reference: string) => {
    const next = requests.filter((item) => item.reference !== reference)
    try {
      if (next.length > 0) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } else {
        window.localStorage.removeItem(STORAGE_KEY)
      }
    } catch {
      setStorageError(true)
      return
    }

    setRequests(next)
    setStorageError(false)
    if (lastReference === reference) setLastReference(null)
  }

  const formatCreated = (value: string) => new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur',
  }).format(new Date(value))

  return (
    <div className="content">
      <header className={styles.pageIntro}>
        <Link href="/home" className="btn btn-link">{t('backToWorkspace')}</Link>
        <h1 className="t-h1">{t('title')}</h1>
        <p className="t-body txt-secondary">{t('intro')}</p>
      </header>

      <div className={styles.notePanel}>
        <strong className="t-small">{t('noticeTitle')}</strong>
        <p className="t-small">{t('noticeBody')}</p>
      </div>

      {storageError && (
        <p className="t-small" role="alert" style={{ color: 'var(--bad-fg)' }}>{t('storageError')}</p>
      )}

      {lastReference && (
        <div className={`card ${styles.dataCard}`} role="status" style={{ marginTop: 16 }}>
          <strong className="t-h3">{t('savedTitle')}</strong>
          <p className="t-body txt-secondary">{t('savedBody')}</p>
          <bdi className={styles.reference}>{lastReference}</bdi>
        </div>
      )}

      {!open && (
        <button type="button" className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => { setOpen(true); setLastReference(null) }} disabled={!ready}>
          {t('newRequest')}
        </button>
      )}

      {open && (
        <form className={`card ${styles.formCard}`} onSubmit={submit} style={{ marginTop: 16 }}>
          <p className="t-caption txt-muted">{t('stepLabel', { current: step + 1, total: 3 })}</p>

          {step === 0 && (
            <>
              <div className={styles.fieldGroup}>
                <label className="field-label" htmlFor="appointment-office">{t('officeLabel')}</label>
                <select id="appointment-office" className="field" value={office} onChange={(event) => {
                  const nextOffice = event.target.value as Office
                  setOffice(nextOffice)
                  setTopic(nextOffice === 'utm' ? 'pass_renewal' : 'settling_in')
                }}>
                  <option value="utm">{t('officeUtm')}</option>
                  <option value="iss">{t('officeIss')}</option>
                </select>
              </div>
              <div className={styles.fieldGroup}>
                <label className="field-label" htmlFor="appointment-topic">{t('topicLabel')}</label>
                <select id="appointment-topic" className="field" value={topic} onChange={(event) => setTopic(event.target.value as Topic)}>
                  {topics.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div className={styles.fieldGroup}>
                <label className="field-label" htmlFor="appointment-mode">{t('modeLabel')}</label>
                <select id="appointment-mode" className="field" value={mode} onChange={(event) => setMode(event.target.value as Mode)}>
                  <option value="in_person">{t('modeInPerson')}</option>
                  <option value="online">{t('modeOnline')}</option>
                  <option value="phone">{t('modePhone')}</option>
                </select>
              </div>
              <div className={styles.fieldGroup}>
                <label className="field-label" htmlFor="appointment-time">{t('timeLabel')}</label>
                <select id="appointment-time" className="field" value={time} onChange={(event) => setTime(event.target.value as TimeWindow)}>
                  <option value="any">{t('timeAny')}</option>
                  <option value="morning">{t('timeMorning')}</option>
                  <option value="afternoon">{t('timeAfternoon')}</option>
                </select>
              </div>
              <div className={styles.fieldGroup}>
                <label className="field-label" htmlFor="appointment-note">{t('noteLabel')}</label>
                <textarea id="appointment-note" className="field" rows={4} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} placeholder={t('notePlaceholder')} />
              </div>
            </>
          )}

          {step === 2 && (
            <div className={styles.fieldGroup}>
              <h2 className="t-h3">{t('reviewTitle')}</h2>
              <p className="t-body txt-secondary">{t('reviewBody')}</p>
              <div className="card" style={{ padding: 14 }}>
                <p className="t-small"><strong>{t('officeLabel')}:</strong> {officeLabel}</p>
                <p className="t-small"><strong>{t('topicLabel')}:</strong> {topicLabel}</p>
                <p className="t-small"><strong>{t('modeLabel')}:</strong> {modeLabel}</p>
                <p className="t-small"><strong>{t('timeLabel')}:</strong> {timeLabel}</p>
                <p className="t-small"><strong>{t('noteLabel')}:</strong> {note.trim() || t('noNote')}</p>
              </div>
            </div>
          )}

          <div className={styles.formActions}>
            <button type="button" className="btn btn-ghost" onClick={() => step === 0 ? setOpen(false) : setStep(step - 1)}>
              {step === 0 ? t('cancel') : t('back')}
            </button>
            {step < 2
              ? <button type="button" className="btn btn-primary" onClick={() => setStep(step + 1)}>{t('next')}</button>
              : <button type="submit" className="btn btn-primary">{t('saveDraft')}</button>}
          </div>
        </form>
      )}

      <section className={styles.requestList} style={{ marginTop: 20 }} aria-live="polite">
        {ready && requests.length === 0 && !open && (
          <div className={`card ${styles.dataCard}`}>
            <h2 className="t-h3">{t('emptyTitle')}</h2>
            <p className="t-body txt-secondary">{t('emptyBody')}</p>
          </div>
        )}
        {requests.map((item) => {
          const oldOffice = item.office === 'utm' ? t('officeUtm') : t('officeIss')
          const oldTopic = {
            pass_renewal: t('topicPassRenewal'), document_check: t('topicDocumentCheck'), office_general: t('topicGeneral'),
            settling_in: t('topicSettlingIn'), accommodation: t('topicAccommodation'), campus_navigation: t('topicCampusNavigation'),
          }[item.topic]
          const oldMode = item.mode === 'in_person' ? t('modeInPerson') : item.mode === 'online' ? t('modeOnline') : t('modePhone')
          const oldTime = item.time === 'any' ? t('timeAny') : item.time === 'morning' ? t('timeMorning') : t('timeAfternoon')
          return (
            <article className={`card ${styles.dataCard}`} key={item.reference}>
              <div className={styles.dataHeader}>
                <h2 className="t-h3">{oldTopic}</h2>
                <span className="pill pill-draft">{t('localOnly')}</span>
              </div>
              <p className="t-small txt-secondary">{oldOffice} | {oldMode} | {oldTime} | {formatCreated(item.createdAt)}</p>
              <bdi className={styles.reference}>{t('reference')}: {item.reference}</bdi>
              {item.note && <p className="t-small txt-secondary">{item.note}</p>}
              <p className="t-caption txt-muted">{t('localOnlyBody')}</p>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => removeDraft(item.reference)}
              >
                {t('removeDraft')}
              </button>
            </article>
          )
        })}
      </section>
    </div>
  )
}
