// Author: Nahid Hasan Rayan (NHR)
'use client'
// SW registration + "A new version is ready — Reload" toast + second-visit install hint.
// The hint is dismissible, one sentence, never a modal.
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useToast } from './Toast'

const HINT_KEY = 'payung-install-hint-dismissed'
const VISITS_KEY = 'payung-visits'

let updateToastShown = false

export function PwaRuntime() {
  const t = useTranslations('pwa')
  const toast = useToast()
  const [showHint, setShowHint] = useState(false)

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    // Mock preview owns the service worker slot; registering both makes them replace each other.
    try { if (window.localStorage.getItem('payung-mock') === '1' && window.location.port) return } catch { /* ignore */ }

    // Count visits — install hint appears on the second visit only.
    let visits = 1
    try {
      visits = Number(window.sessionStorage.getItem(VISITS_KEY) ?? '0') + 1
      window.sessionStorage.setItem(VISITS_KEY, String(visits))
    } catch { /* private mode */ }

    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        reg.addEventListener('updatefound', () => {
          const sw = reg.installing
          sw?.addEventListener('statechange', () => {
            if (sw.state === 'installed' && navigator.serviceWorker.controller && !updateToastShown) {
              updateToastShown = true
              // A new version is ready.
              toast.show({
                message: t('updateReady'),
                action: {
                  label: t('reload'),
                  onClick: () => {
                    sw.postMessage('skip-waiting')
                    window.location.reload()
                  },
                },
              })
            }
          })
        })
      })
      .catch(() => { /* SW is progressive enhancement */ })

    if (visits >= 2) {
      try {
        if (!window.localStorage.getItem(HINT_KEY)) setShowHint(true)
      } catch { /* ignore */ }
    }
  }, [t, toast])

  if (!showHint) return null

  return (
    <div
      className="offline-banner"
      role="status"
      style={{ position: 'fixed', bottom: 'calc(76px + env(safe-area-inset-bottom))', insetInline: 16, maxWidth: 448, marginInline: 'auto', zIndex: 34, background: 'var(--bg-surface)', color: 'var(--txt-primary)', border: '1px solid var(--otl-default)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
    >
      <span className="t-small">{t('installHint')}</span>
      <button
        className="btn btn-ghost t-small"
        style={{ padding: '6px 10px', minHeight: 36 }}
        onClick={() => {
          try {
            window.localStorage.setItem(HINT_KEY, '1')
          } catch { /* ignore */ }
          setShowHint(false)
        }}
      >
        {t('dismiss')}
      </button>
    </div>
  )
}
