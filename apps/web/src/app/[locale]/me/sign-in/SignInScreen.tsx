// Author: Nahid Hasan Rayan (NHR)
'use client'
// Sign-in (P1): email magic-link via the backend's auth. Two fields max, one primary button.
// The full Supabase wiring lands with the backend; the UI contract is fixed here.
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { BackLink } from '@/components/BackLink'
import { useToast } from '@/components/Toast'

export function SignInScreen({ locale }: { locale: string }) {
  const t = useTranslations('account')
  const tc = useTranslations('common')
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)

  const submit = async () => {
    if (!email.includes('@') || sending) return
    setSending(true)
    try {
      const res = await fetch('/api/v1/me/sign-in', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      if (res.ok) {
        toast.show({ message: t('sentLink') })
      } else {
        toast.show({ message: tc('retry'), error: true })
      }
    } catch {
      toast.show({ message: tc('needsInternet'), error: true })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="content">
      <BackLink href="/me" />
      <h1 className="t-h1" style={{ marginBottom: 16 }}>{t('signInTitle')}</h1>
      <div className="card" style={{ padding: 16 }}>
        <label className="field-label" htmlFor="email">{t('email')}</label>
        <input
          id="email"
          type="email"
          className="field"
          value={email}
          autoComplete="email"
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <button className="btn btn-primary btn-full" style={{ marginTop: 16 }} onClick={submit} disabled={sending || !email.includes('@')}>
          {t('sendLink')}
        </button>
      </div>
      <p className="t-small txt-secondary" style={{ marginTop: 16 }}>{t('signedOutBody')}</p>
      <Link href='/me' className='btn btn-link'>{t('signIn')}</Link>
    </div>
  )
}
