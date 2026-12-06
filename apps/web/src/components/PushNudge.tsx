// Author: Nahid Hasan Rayan (NHR)
'use client'
// A one-line offer on Home to get reminders on this device. Hidden once on, blocked, or dismissed.
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { BellRing, X } from 'lucide-react'
import { useStore } from '@/lib/useStore'
import { useToday } from '@/lib/useToday'
import { currentPushState, enablePush, type PushState } from '@/lib/push'
import { Link } from '@/i18n/navigation'
import s from '@/styles/nudge.module.css'

const DISMISS_KEY = 'payung-push-nudge'

export function PushNudge() {
  const t = useTranslations('settings.push')
  const tn = useTranslations('nudge')
  const store = useStore()
  const today = useToday()
  const [state, setState] = useState<PushState | null>(null)
  const [hidden, setHidden] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    try { setHidden(window.localStorage.getItem(DISMISS_KEY) === '1') } catch { setHidden(false) }
    currentPushState().then(setState).catch(() => setState('unsupported'))
  }, [])

  if (hidden || !state || (state !== 'off' && state !== 'install-first')) return null
  const dismiss = () => { setHidden(true); try { window.localStorage.setItem(DISMISS_KEY, '1') } catch { /* fine */ } }

  return (
    <aside className={s.nudge} aria-label={t('title')}>
      <span className={s.icon} aria-hidden="true"><BellRing size={18} /></span>
      <p className={s.text}><strong>{tn('title')}</strong> {state === 'install-first' ? t('state.install-first') : tn('body')}</p>
      {state === 'off' ? (
        <button type="button" className={s.btn} disabled={busy} onClick={async () => { setBusy(true); const next = await enablePush(store, today).catch(() => 'off' as const); setState(next); setBusy(false) }}>{tn('turnOn')}</button>
      ) : <Link href="/me/settings" className={s.btn}>{tn('how')}</Link>}
      <button type="button" className={s.close} onClick={dismiss} aria-label={tn('dismiss')}><X size={16} aria-hidden="true" /></button>
    </aside>
  )
}
