// Author: Nahid Hasan Rayan (NHR)
'use client'
// Contact us: type chips, 500-char counter, honeypot, scrubbed client-side too.
import { useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { useToast } from '@/components/Toast'
import { api, ApiError, NetworkError } from '@/lib/api'
import { track } from '@/lib/telemetry'

const TYPES = ['wrong_info', 'confusing', 'idea', 'contact'] as const
const MAX = 500

export function ContactForm() {
  const t = useTranslations('help.contact')
  const tc = useTranslations('common')
  const locale = useLocale()
  const toast = useToast()
  const [type, setType] = useState<(typeof TYPES)[number]>('wrong_info')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [replyRequested, setReplyRequested] = useState(false)
  const [quotable, setQuotable] = useState(false)
  const [honeypot, setHoneypot] = useState('')
  const [sending, setSending] = useState(false)

  const submit = async () => {
    if (!message.trim() || sending) return
    setSending(true)
    track('contact_open', { type })
    try {
      await api.postProblem({
        type,
        message: message.trim().slice(0, MAX),
        locale,
        ...(email ? { email } : {}),
        replyRequested,
        quotable,
        ...(honeypot ? { website: honeypot } : {}),
      })
      toast.show({ message: t('sent') })
      setMessage('')
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'RATE_LIMITED' || e.code === 'VALIDATION')) {
        toast.show({ message: e.code === 'RATE_LIMITED' ? t('rateLimited') : t('validation'), error: true })
      } else if (e instanceof NetworkError) {
        toast.show({ message: tc('needsInternet'), error: true })
      } else {
        toast.show({ message: t('validation'), error: true })
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <div style={{ marginTop: 32 }}>
      <p className="t-h3" style={{ marginBottom: 8 }}>{t('title')}</p>
      <div className="card" style={{ padding: 16 }}>
        <p className="field-label">{t('type')}</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          {TYPES.map((ty) => (
            <button
              key={ty}
              type="button"
              className="type-card"
              style={{ padding: '8px 12px', width: 'auto', borderColor: type === ty ? 'var(--brand)' : 'var(--otl-default)', background: type === ty ? 'var(--brand-tint)' : 'transparent' }}
              aria-pressed={type === ty}
              onClick={() => setType(ty)}
            >
              <span className="t-small">{t(`types.${ty}`)}</span>
            </button>
          ))}
        </div>

        <label className="field-label" htmlFor="contact-message">{t('message')}</label>
        <textarea
          id="contact-message"
          className="field"
          rows={4}
          maxLength={MAX}
          value={message}
          placeholder={t('messagePlaceholder')}
          onChange={(e) => setMessage(e.target.value)}
          aria-describedby="contact-counter"
        />
        <p id="contact-counter" className="t-caption txt-muted" style={{ marginTop: 4 }}>
          {t('counter', { used: message.length, max: MAX })}
        </p>

        {/* Honeypot — hidden from users, real users never fill it. */}
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          style={{ position: 'absolute', left: '-9999px', height: 1, width: 1, opacity: 0 }}
        />

        <label className="field-label" htmlFor="contact-email" style={{ marginTop: 8 }}>{t('email')}</label>
        <input
          id="contact-email"
          type="email"
          className="field"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <label style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12, cursor: 'pointer' }}>
          <input type="checkbox" checked={replyRequested} onChange={(e) => setReplyRequested(e.target.checked)} style={{ width: 24, height: 24, accentColor: 'var(--brand)' }} />
          <span className="t-small">{t('replyRequested')}</span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
          <input type="checkbox" checked={quotable} onChange={(e) => setQuotable(e.target.checked)} style={{ width: 24, height: 24, accentColor: 'var(--brand)' }} />
          <span className="t-small">{t('quotable')}</span>
        </label>

        <button className="btn btn-primary btn-full" style={{ marginTop: 16 }} onClick={submit} disabled={sending || !message.trim()}>
          {t('submit')}
        </button>
      </div>
    </div>
  )
}
