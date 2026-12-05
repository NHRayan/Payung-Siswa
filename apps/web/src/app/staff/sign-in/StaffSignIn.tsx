// Author: Nahid Hasan Rayan (NHR)
'use client'
// Staff sign-in: email and password, then an authenticator app code (set up on first sign-in).
import { useState, type FormEvent } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Wordmark } from '@/components/canopy/Canopy'
import { CreditLines, ENGLISH_CREDIT } from '@/components/site/SiteCredit'
import { call, StaffError, type Status } from '../api'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'
import st from '@/styles/staff.module.css'

type Step = 'password' | 'enroll' | 'code'

export function StaffSignIn() {
  const [step, setStep] = useState<Step>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [factorId, setFactorId] = useState<string | null>(null)
  const [qr, setQr] = useState<{ qr: string; secret: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError(null)
    try { await fn() } catch (e) { setError(e instanceof StaffError ? e.message : 'You are offline or the server did not answer. Try again.') } finally { setBusy(false) }
  }

  const signIn = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    await call('/api/v1/me/password-sign-in', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase(), password }) })
    const status = await call<Status>('/api/v1/staff/mfa/status')
    if (status.level === 'aal2') { window.location.replace('/staff'); return }
    if (status.factorId) { setFactorId(status.factorId); setStep('code'); return }
    const enrolled = await call<{ factorId: string; qr: string; secret: string }>('/api/v1/staff/mfa/enroll', { method: 'POST' })
    setFactorId(enrolled.factorId); setQr({ qr: enrolled.qr, secret: enrolled.secret }); setStep('enroll')
  }) }

  const verify = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    await call('/api/v1/staff/mfa/verify', { method: 'POST', body: JSON.stringify({ factorId, code }) })
    window.location.replace('/staff')
  }) }

  return (
    <div className={st.center}>
      <div className={st.signInCard}>
        <Wordmark sub="Staff and representatives" />
        {step === 'password' && (
          <form className={ws.card} onSubmit={signIn} noValidate>
            <h1 className={ws.cardTitle}>Sign in to your workspace</h1>
            <p className={ws.cardSub}>For UTM International staff, International Student Society representatives and admins.</p>
            <div className={s.field}><label htmlFor="e" className={s.label}>Email</label>
              <input id="e" type="email" autoComplete="username" className={s.input} value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" /></div>
            <div className={s.field}><label htmlFor="p" className={s.label}>Password</label>
              <input id="p" type="password" autoComplete="current-password" className={s.input} value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" /></div>
            {error && <p className={s.error} role="alert">{error}</p>}
            <button className={ws.btnPrimary} disabled={busy || !email || !password} aria-busy={busy}>Continue</button>
          </form>
        )}
        {step !== 'password' && (
          <form className={ws.card} onSubmit={verify} noValidate>
            <span className={st.shield}><ShieldCheck size={22} aria-hidden="true" /></span>
            <h1 className={ws.cardTitle}>{step === 'enroll' ? 'Set up your authenticator' : 'Enter your authenticator code'}</h1>
            {step === 'enroll' && qr && (
              <>
                <p className={ws.cardSub}>Scan this code with Google Authenticator, Microsoft Authenticator or 1Password. You will need it every time you sign in.</p>
                {/* The QR is an SVG data URI made by the auth server for this account only. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr.qr} alt="Authenticator QR code" className={st.qr} width={184} height={184} />
                <p className={ws.cardSub}>Cannot scan? Enter this key: <code className={st.secret}>{qr.secret}</code></p>
              </>
            )}
            {step === 'code' && <p className={ws.cardSub}>Open your authenticator app and enter the 6-digit code for Payung.</p>}
            <div className={s.field}><label htmlFor="c" className={s.label}>6-digit code</label>
              <input id="c" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className={`${s.input} ${st.code}`} value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} dir="ltr" autoFocus /></div>
            {error && <p className={s.error} role="alert">{error}</p>}
            <button className={ws.btnPrimary} disabled={busy || code.length !== 6} aria-busy={busy}>Verify and open workspace</button>
          </form>
        )}
        <CreditLines {...ENGLISH_CREDIT} compact />
      </div>
    </div>
  )
}
