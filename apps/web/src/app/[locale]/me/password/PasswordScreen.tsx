// Author: Nahid Hasan Rayan (NHR)
'use client'
// Set a new password: after a reset link, or any time from Settings.
import { useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { Eye, EyeOff } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

const strongEnough = (v: string) => v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v)

export function PasswordScreen() {
  const t = useTranslations('account')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [message, setMessage] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!strongEnough(password)) { setMessage(t('errors.password')); return }
    setState('busy'); setMessage(null)
    try {
      const res = await fetch('/api/v1/me/password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }) })
      const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } }
      if (!res.ok) { setMessage(data.error?.message ?? t('errors.generic')); setState('idle'); return }
      setState('done')
    } catch {
      setMessage(t('errors.offline')); setState('idle')
    }
  }

  return (
    <div className={ws.page}>
      <header className={ws.headText}>
        <h1 className={ws.title}>{t('newPasswordTitle')}</h1>
        <p className={ws.lead}>{state === 'done' ? t('newPasswordDone') : t('passwordHelp')}</p>
      </header>
      {state === 'done' ? (
        <Link href="/home" className={ws.btnPrimary}>{t('toHome')}</Link>
      ) : (
        <form className={ws.card} onSubmit={submit} noValidate>
          <div className={s.field}>
            <label htmlFor="np" className={s.label}>{t('newPassword')}</label>
            <div className={s.inputWithBtn}>
              <input id="np" type={show ? 'text' : 'password'} className={s.input} autoComplete="new-password" dir="ltr" maxLength={72}
                value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className={ws.btn} onClick={() => setShow((v) => !v)} aria-label={show ? t('hide') : t('show')} aria-pressed={show}>
                {show ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>
          {message && <p className={s.error} role="alert">{message}</p>}
          <button type="submit" className={ws.btnPrimary} disabled={state === 'busy'} aria-busy={state === 'busy'}>{t('savePassword')}</button>
        </form>
      )}
    </div>
  )
}
