// Author: Nahid Hasan Rayan (NHR)
'use client'
// When the plan or reminders change on this device, the server's copy of the notification
// schedule follows, a moment later and only if it actually changed.
import { useEffect } from 'react'
import { useStore } from '@/lib/useStore'
import { useToday } from '@/lib/useToday'
import { buildSchedule, syncPush } from '@/lib/push'

const SIG_KEY = 'payung-push-sig'

export function PushSync() {
  const store = useStore()
  const today = useToday()
  useEffect(() => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    const sig = JSON.stringify(buildSchedule(store, today).map((i) => [i.key, i.at]))
    let last: string | null = null
    try { last = window.localStorage.getItem(SIG_KEY) } catch { /* private mode */ }
    if (sig === last) return
    const timer = setTimeout(() => {
      syncPush(store, today)
        .then(() => { try { window.localStorage.setItem(SIG_KEY, sig) } catch { /* best effort */ } })
        .catch(() => undefined)
    }, 1500)
    return () => clearTimeout(timer)
  }, [store, today])
  return null
}
