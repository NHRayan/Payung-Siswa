// Author: Nahid Hasan Rayan (NHR)
'use client'
// Finishes sign-in from Supabase's standard email link. The tokens arrive in the URL fragment,
// are sent once to our own server to become HttpOnly cookies, and are wiped from the address bar.
import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link, useRouter } from '@/i18n/navigation'
import { readStore } from '@/lib/repo'
import { Wordmark } from '@/components/canopy/Canopy'
import ws from '@/styles/workspace.module.css'

export function CallbackScreen() {
  const t = useTranslations('callback')
  const router = useRouter()
  const [failed, setFailed] = useState(false)
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    const params = new URLSearchParams(window.location.hash.slice(1))
    window.history.replaceState(null, '', window.location.pathname)
    const recovery = params.get('type') === 'recovery'
    const accessToken = params.get('access_token')
    const refreshToken = params.get('refresh_token')
    if (!accessToken || !refreshToken) { setFailed(true); return }
    void fetch('/api/v1/me/session', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ accessToken, refreshToken }),
    }).then((res) => {
      if (!res.ok) { setFailed(true); return }
      router.replace(recovery ? '/me/password' : readStore().profile ? '/home' : '/welcome/about')
      router.refresh()
    }).catch(() => setFailed(true))
  }, [router])

  return (
    <div className={ws.page}>
      <Wordmark />
      <section className={ws.card} aria-live="polite">
        <h1 className={ws.title}>{failed ? t('failedTitle') : t('title')}</h1>
        <p className={ws.lead}>{failed ? t('failedBody') : t('body')}</p>
        {failed && <Link href="/sign-in?mode=signin" className={ws.btnPrimary}>{t('again')}</Link>}
      </section>
    </div>
  )
}
