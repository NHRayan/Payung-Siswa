// Author: Nahid Hasan Rayan (NHR)
'use client'
// The second step of the one sign-in page, shown only to staff, Society representatives and admins:
// set up an authenticator app (first time) or enter its 6-digit code, then choose where to go.
// Students never see this; their sign-in ends at the password.
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowRight, Briefcase, GraduationCap, ShieldCheck, Smartphone } from 'lucide-react'
import styles from '@/styles/onboarding.module.css'

export interface StaffStatus { userId: string; roles: string[]; isAdmin: boolean; level: string; factorId: string | null }

type Phase = 'loading' | 'enroll' | 'code' | 'done' | 'error'

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { accept: 'application/json', ...(init?.body ? { 'content-type': 'application/json' } : {}) } })
  const body = (await res.json().catch(() => null)) as (T & { error?: { message?: string } }) | null
  if (!res.ok) throw new Error(body?.error?.message ?? 'The server did not answer. Try again.')
  return body as T
}

export function roleName(s: StaffStatus): string {
  if (s.isAdmin) return 'admin'
  if (s.roles.includes('iss')) return 'iss'
  return 'staff'
}

export function StaffStep({ status, reauth, onStudent }: { status: StaffStatus; reauth: boolean; onStudent: () => void }) {
  const t = useTranslations('account.staff')
  const [phase, setPhase] = useState<Phase>('loading')
  const [factorId, setFactorId] = useState<string | null>(status.factorId)
  const [qr, setQr] = useState<{ qr: string; secret: string } | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    if (status.level === 'aal2' && !reauth) { setPhase('done'); return }
    if (status.factorId) { setPhase('code'); return }
    call<{ factorId: string; qr: string; secret: string }>('/api/v1/staff/mfa/enroll', { method: 'POST' })
      .then((r) => { if (live) { setFactorId(r.factorId); setQr({ qr: r.qr, secret: r.secret }); setPhase('enroll') } })
      .catch((e: Error) => { if (live) { setError(e.message); setPhase('error') } })
    return () => { live = false }
  }, [status, reauth])

  async function verify(e: FormEvent) {
    e.preventDefault()
    if (!factorId || code.length !== 6 || busy) return
    setBusy(true); setError(null)
    try {
      await call('/api/v1/staff/mfa/verify', { method: 'POST', body: JSON.stringify({ factorId, code }) })
      setPhase('done')
    } catch (x) {
      setError((x as Error).message); setCode('')
    } finally { setBusy(false) }
  }

  const role = t(`role.${roleName(status)}`)

  if (phase === 'done') {
    return (
      <div className={styles.form}>
        <p className={styles.staffBadge}><ShieldCheck size={16} aria-hidden="true" />{t('verified', { role })}</p>
        <a href="/staff" className={styles.primary}><Briefcase size={18} aria-hidden="true" />{t('openWorkspace')}<ArrowRight size={18} aria-hidden="true" className={styles.flip} /></a>
        <button type="button" className={styles.ghost} onClick={onStudent}><GraduationCap size={18} aria-hidden="true" />{t('openStudent')}</button>
      </div>
    )
  }

  return (
    <form className={styles.form} onSubmit={verify} noValidate>
      <p className={styles.staffBadge}><Briefcase size={16} aria-hidden="true" />{t('recognised', { role })}</p>
      {phase === 'loading' && <p className={styles.help} aria-live="polite">{t('loading')}</p>}
      {phase === 'error' && (
        <>
          <p className={styles.error} role="alert">{error}</p>
          <button type="button" className={styles.ghost} onClick={() => window.location.reload()}>{t('retry')}</button>
          <button type="button" className={styles.ghost} onClick={onStudent}><GraduationCap size={18} aria-hidden="true" />{t('openStudent')}</button>
        </>
      )}
      {phase === 'enroll' && qr && (
        <div className={styles.enroll}>
          <ol className={styles.resetSteps}>
            <li>{t('enroll1')}</li>
            <li>{t('enroll2')}</li>
            <li>{t('enroll3')}</li>
          </ol>
          {/* The QR is a data: URL made by the auth server for this account; nothing loads from elsewhere. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr.qr} alt={t('qrAlt')} className={styles.qr} width={200} height={200} />
          <p className={styles.help}>{t('cantScan')} <code className={styles.secret} dir="ltr">{qr.secret}</code></p>
        </div>
      )}
      {phase === 'code' && <p className={styles.help}><Smartphone size={14} aria-hidden="true" /> {reauth ? t('reauth') : t('codeLead')}</p>}
      {(phase === 'enroll' || phase === 'code') && (
        <>
          <div className={styles.field}>
            <label htmlFor="otp" className={styles.label}>{t('codeLabel')}</label>
            <input id="otp" className={`${styles.input} ${styles.otp}`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr"
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} aria-invalid={Boolean(error)} aria-describedby={error ? 'otp-err' : undefined} autoFocus />
            {error && <p id="otp-err" className={styles.error} role="alert">{error}</p>}
          </div>
          <button type="submit" className={styles.primary} disabled={busy || code.length !== 6} aria-busy={busy}>{t('verify')}<ArrowRight size={18} aria-hidden="true" className={styles.flip} /></button>
          <button type="button" className={styles.ghost} onClick={onStudent}><GraduationCap size={18} aria-hidden="true" />{t('later')}</button>
        </>
      )}
    </form>
  )
}
