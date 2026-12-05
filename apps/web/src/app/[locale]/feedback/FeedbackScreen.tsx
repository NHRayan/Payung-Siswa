// Author: Nahid Hasan Rayan (NHR)
'use client'
// Feedback is named, not anonymous: the team can reply by email.
import { useState, type FormEvent } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { CircleCheck } from 'lucide-react'
import { Link, usePathname } from '@/i18n/navigation'
import { useStore } from '@/lib/useStore'
import { api } from '@/lib/api'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

const TYPES = [['wrong', 'bug'], ['idea', 'idea'], ['liked', 'feedback']] as const

export function FeedbackScreen() {
  const t = useTranslations('feedback')
  const locale = useLocale()
  const path = usePathname()
  const { profile } = useStore()
  const [type, setType] = useState<(typeof TYPES)[number][0] | null>(null)
  const [ease, setEase] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const valid = Boolean(type) && Boolean(ease) && message.trim().length >= 10

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid || state === 'sending') return
    setState('sending')
    const apiType = TYPES.find(([k]) => k === type)![1]
    const sender = profile ? `${profile.displayName} · ${profile.matricNo}` : ''
    try {
      await api.postProblem({
        type: apiType,
        message: `[ease ${ease}/5]${sender ? ` [${sender}]` : ''} ${message.trim()}`.slice(0, 1500),
        page: path, locale, replyRequested: Boolean(profile?.email),
        ...(profile?.email ? { email: profile.email } : {}),
      })
      setState('sent')
    } catch {
      setState('error')
    }
  }

  if (state === 'sent') {
    return (
      <div className={ws.page}>
        <section className={`${ws.card} ${s.receipt}`}>
          <span className={s.receiptIcon}><CircleCheck size={28} aria-hidden="true" /></span>
          <h1 className={ws.title}>{t('thanks')}</h1>
          <p className={ws.lead}>{t('thanksLead')}</p>
          <Link href="/home" className={ws.btnPrimary}>{t('home')}</Link>
        </section>
      </div>
    )
  }

  return (
    <div className={ws.page}>
      <header className={ws.headText}>
        <h1 className={ws.title}>{t('title')}</h1>
        <p className={ws.lead}>{t('lead')}</p>
      </header>
      <form className={ws.card} onSubmit={submit} noValidate>
        <fieldset className={s.field}>
          <legend className={s.label}>{t('typeLabel')}</legend>
          <div className={s.chips}>
            {TYPES.map(([k]) => <button key={k} type="button" className={s.chip} aria-pressed={type === k} onClick={() => setType(k)}>{t(`types.${k}`)}</button>)}
          </div>
        </fieldset>
        <fieldset className={s.field}>
          <legend className={s.label}>{t('easeLabel')}</legend>
          <div className={s.ease}>
            {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={ease === n} aria-label={t('easeN', { n })} onClick={() => setEase(n)}>{n}</button>)}
          </div>
          <div className={s.easeLabels} aria-hidden="true"><span>{t('hard')}</span><span>{t('easy')}</span></div>
        </fieldset>
        <div className={s.field}>
          <label htmlFor="fb" className={s.label}>{t('messageLabel')}</label>
          <textarea id="fb" className={s.textarea} maxLength={1200} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('placeholder')} />
          <span className={s.count}>{message.length}/1200</span>
        </div>
        <p className={ws.cardSub}>{profile ? t('sentAs', { name: profile.displayName, matric: profile.matricNo }) : t('sentAsAccount')}</p>
        {state === 'error' && <p className={s.error} role="alert">{t('error')}</p>}
        <button type="submit" className={ws.btnPrimary} disabled={!valid || state === 'sending'} aria-busy={state === 'sending'}>{t('send')}</button>
      </form>
    </div>
  )
}
