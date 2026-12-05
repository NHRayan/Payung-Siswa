// Author: Nahid Hasan Rayan (NHR)
// Browser MSW bootstrap: mock-first, so the frontend is never blocked on the backend.
// Enabled when PAYUNG_MOCK=1 (or automatically in dev when the API is unreachable).
let started: Promise<boolean> | null = null

/** Starts the mock worker once per page, even when effects run twice in development. */
export function enableMocks(): Promise<boolean> {
  started ??= start()
  return started
}

async function start(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  if (!window.location.port) return false
  const query = new URLSearchParams(window.location.search).has('mock')
  // Remember mock mode, so moving from the landing page to sign-in keeps using mock data.
  if (query) window.localStorage.setItem('payung-mock', '1')
  if (!query && window.localStorage.getItem('payung-mock') !== '1') return false
  const { setupWorker } = await import('msw/browser')
  const { handlers } = await import('./handlers')
  const worker = setupWorker(...handlers)
  await worker.start({ quiet: true })
  return true
}
