// Author: Nahid Hasan Rayan (NHR)
// Payung service worker: app shell + rules + knowledge pack precached;
// runtime cache for kit/offices; cache-first for static. Update toast handled client-side.
const VERSION = 'payung-v2'
const SHELL = `${VERSION}-shell`
const RUNTIME = `${VERSION}-runtime`

const SHELL_ASSETS = [
  '/',
  '/en/check',
  '/en',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
]

// Data the offline experience needs. The build-time fallback covers first load;
// these responses are cached on first successful fetch and refreshed in the background.
const DATA_PATHS = ['/api/v1/rules/current', '/api/v1/assistant/knowledge', '/api/v1/config']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // API data: network-first with cache fallback so rule updates arrive, offline still works.
  if (url.pathname.startsWith('/api/v1/')) {
    if (!DATA_PATHS.some((p) => url.pathname === p)) return
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone()
          caches.open(RUNTIME).then((cache) => cache.put(request, copy))
          return res
        })
        .catch(() => caches.match(request)),
    )
    return
  }

  // Static assets and pages: cache-first, refresh in background (stale-while-revalidate).
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            const copy = res.clone()
            caches.open(SHELL).then((cache) => cache.put(request, copy))
            return res
          }),
      ),
    )
    return
  }

  // Navigations: network-first with shell fallback (offline shows the cached app).
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone()
          caches.open(RUNTIME).then((cache) => cache.put(request, copy))
          return res
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('/en/check'))),
    )
  }
})

// Reminders: shown even when no Payung tab is open. The payload carries a title, a short body,
// an in-app path and a tag so the same reminder replaces itself instead of stacking.
self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { title: 'Payung Siswa', body: event.data ? event.data.text() : '' } }
  const title = data.title || 'Payung Siswa'
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    tag: data.tag || 'payung',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: { url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/home' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = (event.notification.data && event.notification.data.url) || '/home'
  const target = new URL(path, self.location.origin).href
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
    for (const w of wins) {
      if (w.url.startsWith(self.location.origin) && 'focus' in w) { w.navigate(target); return w.focus() }
    }
    return self.clients.openWindow(target)
  }))
})
