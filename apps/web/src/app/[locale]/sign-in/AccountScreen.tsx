// Author: Nahid Hasan Rayan (NHR)
'use client'
// Create an account or sign in: student email, then a 6-digit code. No passwords.
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowRight, Info } from 'lucide-react'
import { Link, useRouter } from '@/i18n/navigation'
import { OnboardingFrame } from '@/components/onboarding/OnboardingFrame'
import { readStore } from '@/lib/repo'
import styles from '@/styles/onboarding.module.css'

const RESEND_SECONDS = 60
const CODE_LENGTH = 6
const STUDENT_DOMAIN = '@graduate.utm.my'
const EMAIL_KEY = 'payung-pending-email'

export function AccountScreen({ locale, mode, linkError = false }: { locale: string; mode: 'create' | 'signin'; linkError?: boolean }) {
  const t = useTranslations('onboard')
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(linkError ? t('errors.link') : null)
  const [wait, setWait] = useState(0)
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (wait <= 0) return
    const id = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(id)
  }, [wait])

  const trimmed = email.trim().toLowerCase()
  const looksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
  const notStudent = looksValid && !trimmed.endsWith(STUDENT_DOMAIN)
  const code = digits.join('')

  async function request() {
    if (!looksValid || busy) return
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/v1/me/sign-in', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: trimmed, locale }),
      })
      if (res.ok) {
        setStep('code')
        setDigits(Array(CODE_LENGTH).fill(''))
        setWait(RESEND_SECONDS)
        try { sessionStorage.setItem(EMAIL_KEY, trimmed) } catch { /* private mode */ }
        requestAnimationFrame(() => inputs.current[0]?.focus())
      } else {
        setMessage(res.status === 429 ? t('errors.tooMany') : res.status >= 500 ? t('errors.send') : t('errors.retry'))
      }
    } catch {
      setMessage(t('errors.offline'))
    } finally {
      setBusy(false)
    }
  }

  async function verify(full: string) {
    if (busy || full.length !== CODE_LENGTH) return
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/v1/me/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: trimmed, code: full }),
      })
      if (res.ok) {
        const hasProfile = Boolean(readStore().profile)
        router.replace(hasProfile ? '/home' : '/welcome/about')
        router.refresh()
        return
      }
      setMessage(res.status === 429 ? t('errors.tooMany') : t('errors.codeInvalid'))
      setDigits(Array(CODE_LENGTH).fill(''))
      inputs.current[0]?.focus()
    } catch {
      setMessage(t('errors.offline'))
    } finally {
      setBusy(false)
    }
  }

  function fill(from: number, raw: string) {
    const clean = raw.replace(/\D/g, '')
    if (!clean) return
    const next = [...digits]
    for (let i = 0; i < clean.length && from + i < CODE_LENGTH; i++) next[from + i] = clean[i]!
    setDigits(next)
    const last = Math.min(CODE_LENGTH - 1, from + clean.length)
    inputs.current[last]?.focus()
    if (next.every(Boolean)) void verify(next.join(''))
  }

  function onKey(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      const next = [...digits]
      next[i - 1] = ''
      setDigits(next)
      inputs.current[i - 1]?.focus()
      e.preventDefault()
    }
    if (e.key === 'ArrowLeft' && i > 0) inputs.current[i - 1]?.focus()
    if (e.key === 'ArrowRight' && i < CODE_LENGTH - 1) inputs.current[i + 1]?.focus()
  }

  function onPaste(i: number, e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault()
    fill(i, e.clipboardData.getData('text'))
  }

  const submitEmail = (e: FormEvent) => {
    e.preventDefault()
    void request()
  }

  if (step === 'email') {
    return (
      <OnboardingFrame step="email">
        <h1 className={styles.title}>{mode === 'signin' ? t('email.signInTitle') : t('email.title')}</h1>
        <p className={styles.lead}>{t('email.lead')}</p>
        <form className={styles.form} onSubmit={submitEmail} noValidate>
          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>{t('email.label')}</label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              spellCheck={false}
              className={styles.input}
              placeholder={t('email.placeholder')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-describedby="email-help"
              dir="ltr"
              autoFocus
            />
            <p id="email-help" className={styles.help}>{t('email.help')}</p>
            {notStudent && (
              <p className={styles.soft} role="status">
                <Info size={16} strokeWidth={1.75} aria-hidden="true" />
                {t('email.notStudent')}
              </p>
            )}
          </div>
          {message && <p className={styles.error} role="alert">{message}</p>}
          <button type="submit" className={styles.primary} disabled={!looksValid || busy} aria-busy={busy}>
            {t('email.send')}
            <ArrowRight size={18} strokeWidth={2} aria-hidden="true" className={styles.flip} />
          </button>
        </form>
        <p className={styles.switch}>
          {mode === 'signin' ? t('email.noAccount') : t('email.haveAccount')}{' '}
          <Link href={mode === 'signin' ? '/sign-in' : '/sign-in?mode=signin'}>
            {mode === 'signin' ? t('email.create') : t('email.signIn')}
          </Link>
        </p>
      </OnboardingFrame>
    )
  }

  return (
    <OnboardingFrame step="code">
      <h1 className={styles.title}>{t('code.title')}</h1>
      <p className={styles.lead}>
        {t('code.lead')} <strong dir="ltr">{trimmed}</strong>.
      </p>
      <form className={styles.form} onSubmit={(e) => { e.preventDefault(); void verify(code) }} noValidate>
        <fieldset className={styles.codeSet}>
          <legend className={styles.label}>{t('code.label')}</legend>
          <div className={styles.codeRow} dir="ltr">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => { inputs.current[i] = el }}
                className={styles.codeBox}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                maxLength={i === 0 ? CODE_LENGTH : 1}
                value={d}
                aria-label={t('code.digit', { n: i + 1, total: CODE_LENGTH })}
                aria-invalid={message === t('errors.codeInvalid')}
                onChange={(e) => {
                  const v = e.target.value
                  if (v.length > 1) fill(i, v)
                  else if (/^\d?$/.test(v)) {
                    const next = [...digits]
                    next[i] = v
                    setDigits(next)
                    if (v && i < CODE_LENGTH - 1) inputs.current[i + 1]?.focus()
                    if (next.every(Boolean)) void verify(next.join(''))
                  }
                }}
                onKeyDown={(e) => onKey(i, e)}
                onPaste={(e) => onPaste(i, e)}
              />
            ))}
          </div>
          <p className={styles.help}>{t('code.help')}</p>
        </fieldset>
        {message && <p className={styles.error} role="alert">{message}</p>}
        <button type="submit" className={styles.primary} disabled={code.length !== CODE_LENGTH || busy} aria-busy={busy}>
          {t('code.verify')}
        </button>
        <div className={styles.row}>
          <button type="button" className={styles.ghost} onClick={() => { setStep('email'); setMessage(null) }}>
            {t('code.change')}
          </button>
          <button type="button" className={styles.ghost} disabled={wait > 0 || busy} onClick={() => void request()}>
            {wait > 0 ? t('code.resendIn', { seconds: `0:${String(wait).padStart(2, '0')}` }) : t('code.resend')}
          </button>
        </div>
      </form>
    </OnboardingFrame>
  )
}
