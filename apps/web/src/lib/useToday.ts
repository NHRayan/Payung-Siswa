// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useSyncExternalStore } from 'react'

const KEY = 'payung-demo-clock'

let cached: string | null = null
function computeToday(): string {
  const demo = typeof window !== 'undefined' ? window.localStorage.getItem(KEY) : null
  if (demo) return demo
  // KL calendar day, en-CA gives YYYY-MM-DD. Never new Date() in a component.
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date())
}

const listeners = new Set<() => void>()
let tick: ReturnType<typeof setInterval> | null = null

function subscribe(cb: () => void) {
  listeners.add(cb)
  if (!tick) {
    tick = setInterval(() => {
      const now = computeToday()
      if (now !== cached) {
        cached = now
        listeners.forEach((l) => l())
      }
    }, 60_000)
  }
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0 && tick) {
      clearInterval(tick)
      tick = null
    }
  }
}

export function getToday(): string {
  if (cached === null) cached = computeToday()
  return cached
}

export function setDemoClock(date: string | null) {
  if (typeof window === 'undefined') return
  if (date) window.localStorage.setItem(KEY, date)
  else window.localStorage.removeItem(KEY)
  cached = null
  const now = getToday()
  listeners.forEach((l) => l())
  return now
}

export function demoClockValue(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(KEY)
}

/** The Kuala Lumpur calendar day, memoised per day, demo-clock overridable. */
export function useToday(): string {
  return useSyncExternalStore(subscribe, getToday, () => '1970-01-01')
}
