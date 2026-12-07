// Author: Nahid Hasan Rayan (NHR)
'use client'
import { act } from './usage'
// Reminder notifications on this device. The browser gives a push subscription; Payung sends it
// with the reminder times worked out from the plan, and the server delivers them when due, even
// when Payung is closed. iPhone and iPad need Payung added to the Home Screen first (iOS 16.4+).
import { renewalDates, addDays } from '@payung/engine'
import type { Store } from './repo'

export type PushState = 'unsupported' | 'install-first' | 'blocked' | 'off' | 'on' | 'not-configured'

export interface ScheduleItem { key: string; at: string; title: string; body: string; url: string }

const KL = '+08:00'
const at = (day: string, time = '09:00') => `${day}T${time}:00${KL}`

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}
function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** Reminders from the plan: the same ones the roadmap lists, plus document expiries and the student's own. */
export function buildSchedule(store: Store, today: string): ScheduleItem[] {
  const out: ScheduleItem[] = []
  const off = new Set(store.remindersOff)
  const pass = store.obligations.find((o) => o.type === 'student_pass')
  if (pass) {
    try {
      const d = renewalDates(pass.expiry)
      const auto = [
        { id: 'reminder', day: d.reminder, title: 'Renewal starts next week', body: 'Your student pass renewal window opens in 7 days. Check your passport and photos now.', url: '/plan' },
        { id: 'start', day: d.start, title: 'Start your renewal today', body: 'Request your letters and gather the counter checklist.', url: '/plan' },
        { id: 'target', day: addDays(d.target, -2), title: 'Submit in 2 days', body: 'Aim to hand in your renewal at the UTMKL Services counter by your submit-by date.', url: '/plan/ready' },
        { id: 'lastDay', day: addDays(d.lastDay, -3), title: '3 days to the last day', body: 'After the last day the RM154 Special Pass applies. Submit now if you have not.', url: '/plan/ready' },
      ]
      for (const r of auto) if (!off.has(r.id)) out.push({ key: `renewal-${r.id}-${pass.expiry}`, at: at(r.day), title: r.title, body: r.body, url: r.url })
    } catch { /* an invalid date never blocks the rest */ }
  }
  for (const o of store.obligations) {
    if (o.type === 'passport' || o.type === 'insurance' || o.type === 'ikad') {
      const name = o.type === 'passport' ? 'Your passport' : o.type === 'insurance' ? 'Your insurance' : 'Your i-Kad'
      out.push({ key: `expiry-${o.type}-${o.expiry}`, at: at(addDays(o.expiry, -30)), title: `${name} expires in 30 days`, body: 'Open Payung to see what to do next.', url: '/documents' })
    }
  }
  for (const r of store.customReminders) {
    out.push({ key: `custom-${r.id}`, at: at(r.date, r.time), title: 'Payung reminder', body: r.note.slice(0, 160), url: '/roadmap' })
  }
  const now = Date.now()
  void today
  return out.filter((i) => Date.parse(i.at) > now - 3600_000).sort((a, b) => a.at.localeCompare(b.at)).slice(0, 40)
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration()
  if (existing) return existing
  await navigator.serviceWorker.register('/sw.js')
  return navigator.serviceWorker.ready
}

export async function currentPushState(): Promise<PushState> {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'install-first' : 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  return sub && Notification.permission === 'granted' ? 'on' : 'off'
}

async function serverKey(): Promise<string | null> {
  const res = await fetch('/api/v1/push/key')
  if (!res.ok) return null
  return ((await res.json()) as { key: string | null }).key
}

async function send(sub: PushSubscription, schedule: ScheduleItem[]): Promise<void> {
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
  const res = await fetch('/api/v1/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ subscription: { endpoint: json.endpoint, keys: json.keys }, schedule }) })
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? 'Could not save notifications.')
}

export async function enablePush(store: Store, today: string): Promise<PushState> {
  act('reminders_on')
  const key = await serverKey()
  if (!key) return 'not-configured'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off'
  const reg = await registration()
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }))
  await send(sub, buildSchedule(store, today))
  return 'on'
}

export async function disablePush(): Promise<PushState> {
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (sub) {
    await fetch('/api/v1/push/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => undefined)
    await sub.unsubscribe().catch(() => undefined)
  }
  return 'off'
}

/** Keeps the server's copy of the schedule in step with the plan. Quietly does nothing when push is off. */
export async function syncPush(store: Store, today: string): Promise<void> {
  if (!pushSupported() || Notification.permission !== 'granted') return
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (sub) await send(sub, buildSchedule(store, today))
}

export async function testPush(): Promise<boolean> {
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (!sub) return false
  const res = await fetch('/api/v1/push/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) })
  return res.ok
}

/** Admins: subscribe this device so security alerts can reach it. Keeps any reminder schedule already saved. */
export async function enableAlertsHere(): Promise<PushState> {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'install-first' : 'unsupported'
  const key = await serverKey()
  if (!key) return 'not-configured'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off'
  const reg = await registration()
  const existing = await reg.pushManager.getSubscription()
  if (existing) return 'on'
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) })
  await send(sub, [])
  return 'on'
}
