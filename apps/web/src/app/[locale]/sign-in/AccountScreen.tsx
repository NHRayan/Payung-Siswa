// Author: Nahid Hasan Rayan (NHR)
'use client'
// Create an account (name, email, matric number, password, terms) or sign in with email and password.
// Forgotten passwords go through Supabase's standard reset email.
import { useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowRight, Eye, EyeOff, Info, MailCheck } from 'lucide-react'
import { Link, useRouter } from '@/i18n/navigation'
import { OnboardingFrame } from '@/components/onboarding/OnboardingFrame'
import { LegalSheet } from '@/components/legal/LegalSheet'
import { readStore } from '@/lib/repo'
import styles from '@/styles/onboarding.module.css'

const STUDENT_DOMAIN = '@graduate.utm.my'
const DRAFT_KEY = 'payung-onboarding-draft'
type Mode = 'create' | 'signin' | 'forgot'
type Done = null | 'confirm' | 'reset'

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
const strongEnough = (v: string) => v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v)

export function AccountScreen({ locale, mode: initial, linkError = false }: { locale: string; mode: 'create' | 'signin'; linkError?: boolean }) {
  const t = useTranslations('account')
  const router = useRouter()
  const [mode, setMode] = useState<Mode>(initial)
  const [done, setDone] = useState<Done>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [matric, setMatric] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [terms, setTerms] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(linkError ? t('errors.link') : null)
  const [legal, setLegal] = useState<'terms' | 'privacy' | null>(null)
  const [exists, setExists] = useState(false)

  const addr = email.trim().toLowerCase()
  const errs = {
    name: mode === 'create' && !name.trim() ? t('errors.name') : null,
    email: !isEmail(addr) ? t('errors.email') : null,
    matric: mode === 'create' && !/^[A-Z0-9]{6,12}$/.test(matric) ? t('errors.matric') : null,
    password: mode === 'forgot' ? null : mode === 'create' ? (strongEnough(password) ? null : t('errors.password')) : (password ? null : t('errors.passwordEmpty')),
    terms: mode === 'create' && !terms ? t('errors.terms') : null,
  }
  const valid = Object.values(errs).every((e) => !e)
  const show_ = (k: keyof typeof errs) => (tried ? errs[k] : null)

  function switchTo(m: Mode) {
    setMode(m); setTried(false); setMessage(null); setDone(null)
  }

  async function post(path: string, body: unknown): Promise<{ ok: boolean; status: number; data: { signedIn?: boolean; error?: { message?: string } } }> {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const data = (await res.json().catch(() => ({}))) as { signedIn?: boolean; error?: { message?: string } }
    return { ok: res.ok, status: res.status, data }
  }

  function enter() {
    router.replace(readStore().profile ? '/home' : '/welcome/about')
    router.refresh()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTried(true)
    if (!valid || busy) return
    setBusy(true)
    setMessage(null)
    try {
      if (mode === 'create') {
        const r = await post('/api/v1/me/sign-up', { name: name.trim(), email: addr, matric, password, acceptTerms: true })
        if (r.status === 409) { setExists(true); setMessage(t('errors.exists')); return }
        if (!r.ok) { setMessage(r.status === 429 ? t('errors.tooMany') : r.data.error?.message ?? t('errors.generic')); return }
        try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ displayName: name.trim(), matricNo: matric, terms: true })) } catch { /* private mode */ }
        if (r.data.signedIn) enter()
        else setDone('confirm')
      } else if (mode === 'signin') {
        const r = await post('/api/v1/me/password-sign-in', { email: addr, password })
        if (!r.ok) { setMessage(r.status === 429 ? t('errors.tooMany') : r.data.error?.message ?? t('errors.generic')); return }
        enter()
      } else {
        const r = await post('/api/v1/me/password-reset', { email: addr })
        if (!r.ok) { setMessage(r.status === 429 ? t('errors.tooMany') : t('errors.generic')); return }
        setDone('reset')
      }
    } catch {
      setMessage(t('errors.offline'))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <OnboardingFrame step="account" locale={locale}>
        <span className={styles.doneIcon}><MailCheck size={28} strokeWidth={1.75} aria-hidden="true" /></span>
        <h1 className={styles.title}>{t(`${done}.title`)}</h1>
        <p className={styles.lead}>{t(`${done}.lead`)} <strong dir="ltr">{addr}</strong></p>
        <p className={styles.help}>{t(`${done}.help`)}</p>
        <button type="button" className={styles.ghost} onClick={() => switchTo('signin')}>{t('backToSignIn')}</button>
      </OnboardingFrame>
    )
  }

  const title = mode === 'create' ? t('createTitle') : mode === 'signin' ? t('signInTitle') : t('forgotTitle')
  const lead = mode === 'create' ? t('createLead') : mode === 'signin' ? t('signInLead') : t('forgotLead')

  return (
    <OnboardingFrame step="account" locale={locale}>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.lead}>{lead}</p>
      <form className={styles.form} onSubmit={submit} noValidate>
        {mode === 'create' && (
          <div className={styles.field}>
            <label htmlFor="name" className={styles.label}>{t('name')}</label>
            <input id="name" className={styles.input} autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(show_('name'))} aria-describedby={show_('name') ? 'name-err' : undefined} />
            {show_('name') && <p id="name-err" className={styles.fieldError}>{errs.name}</p>}
          </div>
        )}

        <div className={styles.field}>
          <label htmlFor="email" className={styles.label}>{t('email')}</label>
          <input id="email" type="email" inputMode="email" autoComplete={mode === 'create' ? 'email' : 'username'} spellCheck={false} dir="ltr"
            className={styles.input} placeholder="you@graduate.utm.my" value={email} onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(show_('email'))} aria-describedby="email-help" />
          {show_('email') ? <p id="email-help" className={styles.fieldError}>{errs.email}</p>
            : mode === 'create' && <p id="email-help" className={styles.help}>{t('emailHelp')}</p>}
          {mode === 'create' && isEmail(addr) && !addr.endsWith(STUDENT_DOMAIN) && (
            <p className={styles.soft} role="status"><Info size={16} strokeWidth={1.75} aria-hidden="true" />{t('notStudent')}</p>
          )}
        </div>

        {mode === 'create' && (
          <div className={styles.field}>
            <label htmlFor="matric" className={styles.label}>{t('matric')}</label>
            <input id="matric" className={`${styles.input} ${styles.mono}`} autoComplete="off" spellCheck={false} dir="ltr" maxLength={12} placeholder="A24MJ0000"
              value={matric} onChange={(e) => setMatric(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              aria-invalid={Boolean(show_('matric'))} aria-describedby="matric-help" />
            <p id="matric-help" className={show_('matric') ? styles.fieldError : styles.help}>{show_('matric') ?? t('matricHelp')}</p>
          </div>
        )}

        {mode !== 'forgot' && (
          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="password" className={styles.label}>{t('password')}</label>
              {mode === 'signin' && <button type="button" className={styles.linkBtn} onClick={() => switchTo('forgot')}>{t('forgot')}</button>}
            </div>
            <div className={styles.passwordWrap}>
              <input id="password" type={show ? 'text' : 'password'} className={styles.input} dir="ltr" maxLength={72}
                autoComplete={mode === 'create' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(show_('password'))} aria-describedby="password-help" />
              <button type="button" className={styles.eye} onClick={() => setShow((v) => !v)} aria-label={show ? t('hide') : t('show')} aria-pressed={show}>
                {show ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            {(mode === 'create' || show_('password')) && (
              <p id="password-help" className={show_('password') ? styles.fieldError : styles.help}>{show_('password') ?? t('passwordHelp')}</p>
            )}
          </div>
        )}

        {mode === 'create' && (
          <label className={`${styles.check} ${show_('terms') ? styles.checkError : ''}`}>
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} aria-invalid={Boolean(show_('terms'))} />
            <span>
              {t('agree')} <button type="button" className={styles.linkBtn} onClick={(e) => { e.preventDefault(); setLegal('terms') }}>{t('termsLink')}</button> {t('and')} <button type="button" className={styles.linkBtn} onClick={(e) => { e.preventDefault(); setLegal('privacy') }}>{t('privacyLink')}</button>. {t('agreeTail')}
            </span>
          </label>
        )}

        {message && <p className={styles.error} role="alert">{message}</p>}
        {exists && mode === 'create' && (
          <div className={styles.row}>
            <button type="button" className={styles.ghost} onClick={() => { setExists(false); setMode('signin'); setMessage(null); setPassword('') }}>{t('signIn')}</button>
            <button type="button" className={styles.ghost} onClick={() => { setExists(false); setMode('forgot'); setMessage(null) }}>{t('forgot')}</button>
          </div>
        )}
        <button type="submit" className={styles.primary} disabled={busy} aria-busy={busy}>
          {mode === 'create' ? t('create') : mode === 'signin' ? t('signIn') : t('sendReset')}
          <ArrowRight size={18} strokeWidth={2} aria-hidden="true" className={styles.flip} />
        </button>
      </form>
      <LegalSheet kind={legal} onClose={() => setLegal(null)} />
      <p className={styles.switch}>
        {mode === 'create' ? (
          <>{t('haveAccount')} <button type="button" className={styles.linkBtn} onClick={() => switchTo('signin')}>{t('signIn')}</button></>
        ) : (
          <>{t('noAccount')} <button type="button" className={styles.linkBtn} onClick={() => switchTo('create')}>{t('createShort')}</button></>
        )}
      </p>
    </OnboardingFrame>
  )
}
