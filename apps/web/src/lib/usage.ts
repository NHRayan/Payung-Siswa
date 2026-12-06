// Author: Nahid Hasan Rayan (NHR)
'use client'
// Anonymous usage counts: which pages and features students open, so the team knows what helps.
// No name, account, IP or page content: only a page or feature key and a visitor code that
// changes every day, so one person cannot be followed across days. Browsers that send
// Do Not Track or Global Privacy Control are never counted.

const KEY_RE = /^[a-z][a-z0-9_/:-]{0,59}$/
const ANON = 'payung-anon'

function optedOut(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean }
  return n.doNotTrack === '1' || n.globalPrivacyControl === true
}

function anonId(): string {
  try {
    let id = window.localStorage.getItem(ANON)
    if (!id) { id = crypto.randomUUID(); window.localStorage.setItem(ANON, id) }
    return id
  } catch { return 'private-mode-visitor' }
}

function send(kind: 'view' | 'act', key: string) {
  key = key.toLowerCase()
  if (typeof window === 'undefined' || !KEY_RE.test(key) || optedOut()) return
  const body = JSON.stringify({ kind, key, anonId: anonId(), locale: document.documentElement.lang || undefined })
  try {
    if (navigator.sendBeacon?.('/api/v1/usage', new Blob([body], { type: 'application/json' }))) return
  } catch { /* fall through */ }
  fetch('/api/v1/usage', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => undefined)
}

/** The page a path belongs to, without the locale or anything that identifies a record. */
export function pageKey(pathname: string): string {
  const p = pathname.replace(/^\/(en|ms|zh-Hans|ar)(?=\/|$)/, '') || '/'
  return p
    .replace(/\/PS-[A-Z0-9]+/gi, '/:ref')
    .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, '/:id')
    .replace(/\/\d+(?=\/|$)/g, '/:n')
    .toLowerCase()
    .slice(0, 60)
}

let lastView = ''
export function view(pathname: string) {
  const key = pageKey(pathname)
  if (key === lastView) return
  lastView = key
  send('view', key)
}

/** A feature was used: "ask_sent", "document_saved", "weather_shuffle"… */
export function act(key: string) { send('act', key) }
