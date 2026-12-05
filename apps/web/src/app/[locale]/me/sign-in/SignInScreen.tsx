// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { Link, useRouter } from '@/i18n/navigation'
import { BackLink } from '@/components/BackLink'

const RESEND_SECONDS = 60

export function SignInScreen({ locale }: { locale: string }) {
  const t = useTranslations('account')
  const tc = useTranslations('common')
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [wait, setWait] = useState(0)

  useEffect(() => {
    if (wait <= 0) return
    const id = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(id)
  }, [wait])

  async function request() {
    if (!email.includes('@') || busy) return
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/v1/me/sign-in', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email.trim(), locale }) })
      if (res.ok) { setStep('code'); setCode(''); setWait(RESEND_SECONDS) }
      else setMessage(res.status === 429 ? t('tooMany') : tc('retry'))
    } catch {
      setMessage(tc('needsInternet'))
    } finally {
      setBusy(false)
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    if (busy || !/^\d{6,10}$/.test(code.trim())) return
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/v1/me/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email.trim(), code: code.trim() }) })
      if (res.ok) { router.replace('/home'); router.refresh(); return }
      setMessage(res.status === 429 ? t('tooMany') : t('codeInvalid'))
    } catch {
      setMessage(tc('needsInternet'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="content">
      <BackLink href="/me" />
      {step === 'email' ? (
        <>
          <h1 className="t-h1" style={{ marginBottom: 16 }}>{t('signInTitle')}</h1>
          <form className="card" style={{ padding: 16 }} onSubmit={(e) => { e.preventDefault(); void request() }}>
            <label className="field-label" htmlFor="email">{t('email')}</label>
            <input id="email" type="email" inputMode="email" className="field" value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
            <button className="btn btn-primary btn-full" style={{ marginTop: 16 }} disabled={busy || !email.includes('@')}>{t('sendLink')}</button>
          </form>
          <p className="t-small txt-secondary" style={{ marginTop: 16 }}>{t('signedOutBody')}</p>
        </>
      ) : (
        <>
          <h1 className="t-h1" style={{ marginBottom: 8 }}>{t('codeTitle')}</h1>
          <p className="t-body txt-secondary" style={{ marginBottom: 16 }}>{t('codeBody', { email: email.trim() })}</p>
          <form className="card" style={{ padding: 16 }} onSubmit={verify}>
            <label className="field-label" htmlFor="code">{t('codeLabel')}</label>
            <input id="code" className="field" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={10} dir="ltr" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-invalid={message === t('codeInvalid')} autoFocus />
            {message && <p className="t-small" role="alert" style={{ color: 'var(--bad-fg)', marginTop: 8 }}>{message}</p>}
            <button className="btn btn-primary btn-full" style={{ marginTop: 16 }} disabled={busy || code.length < 6}>{t('verifyCode')}</button>
          </form>
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost" disabled={wait > 0 || busy} onClick={() => void request()}>{wait > 0 ? t('resendIn', { seconds: wait }) : t('resend')}</button>
            <button type="button" className="btn btn-link" onClick={() => { setStep('email'); setMessage(null) }}>{t('changeEmail')}</button>
          </div>
        </>
      )}
      <Link href="/me" className="btn btn-link" style={{ marginTop: 16 }}>{t('signIn')}</Link>
    </div>
  )
}
