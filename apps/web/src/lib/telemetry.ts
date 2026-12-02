// Author: Nahid Hasan Rayan (NHR)
'use client'
// Client-side guard mirrors the server zod so we never send what the server would reject.
import type { TelemetryEvent } from '@payung/contract'

const FORBIDDEN_PROP_KEY = /(mail|expiry|date|passport|phone|name|message|text|note|free|address)/i
const EVENT_NAMES = ['app_open', 'check_run', 'kit_open', 'guide_step_done', 'search', 'assistant_ask', 'locale_change', 'contact_open', 'office_open', 'map_open'] as const
const PROP_VALUE = /^[A-Za-z0-9_.:-]{1,40}$/

function anonId(): string {
  const KEY = 'payung-anon'
  let id = window.localStorage.getItem(KEY)
  if (!id) {
    id = crypto.randomUUID()
    try {
      window.localStorage.setItem(KEY, id)
    } catch { /* in-memory is fine */ }
  }
  return id
}

let queue: TelemetryEvent[] = []
let timer: ReturnType<typeof setTimeout> | null = null

function sanitize(event: TelemetryEvent): TelemetryEvent | null {
  if (!EVENT_NAMES.includes(event.name)) return null
  const props: Record<string, string | number | boolean> = {}
  for (const [k, v] of Object.entries(event.props ?? {})) {
    if (FORBIDDEN_PROP_KEY.test(k)) continue
    if (typeof v === 'string' && !PROP_VALUE.test(v)) continue
    if (typeof v === 'number' && !Number.isFinite(v)) continue
    props[k] = v
  }
  return { name: event.name, props, ...(event.q ? { q: event.q.slice(0, 200) } : {}), ...(event.hits !== undefined ? { hits: event.hits } : {}) }
}

function flush(enabled: boolean, locale?: string) {
  const events = queue
  queue = []
  if (!events.length || !enabled) return
  const body = JSON.stringify({ anonId: anonId(), telemetryEnabled: true, locale, events })
  try {
    navigator.sendBeacon?.('/api/v1/telemetry/events', new Blob([body], { type: 'application/json' }))
  } catch {
    fetch('/api/v1/telemetry/events', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {})
  }
}

export function track(name: (typeof EVENT_NAMES)[number], props: Record<string, string | number | boolean> = {}, extra?: { q?: string; hits?: number }) {
  const event = sanitize({ name, props, ...extra })
  if (!event) return
  queue.push(event)
  if (timer) return
  // Batched: send within 3s or on flushNow.
  timer = setTimeout(() => {
    timer = null
    flushNow()
  }, 3000)
}

export function flushNow() {
  const enabled = readConsentAnalytics()
  const locale = document.documentElement.lang || 'en'
  flush(enabled, locale)
}

function readConsentAnalytics(): boolean {
  try {
    const raw = window.localStorage.getItem('payung-store')
    if (!raw) return false
    return Boolean(JSON.parse(raw).consent?.analytics)
  } catch {
    return false
  }
}

export function reportClientError(message: string, route: string) {
  try {
    navigator.sendBeacon?.('/api/v1/telemetry/errors', new Blob([JSON.stringify({ message: message.slice(0, 300), route: route.slice(0, 120) })], { type: 'application/json' }))
  } catch { /* best effort */ }
}
