// Author: Nahid Hasan Rayan (NHR)
// Browser MSW bootstrap: mock-first, so the frontend is never blocked on the backend.
// Enabled when PAYUNG_MOCK=1 (or automatically in dev when the API is unreachable).
export async function enableMocks(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  if (!window.location.port) return false
  const force = new URLSearchParams(window.location.search).has('mock') || window.localStorage.getItem('payung-mock') === '1'
  if (!force) return false
  const { setupWorker } = await import('msw/browser')
  const { handlers } = await import('./handlers')
  const worker = setupWorker(...handlers)
  await worker.start({ quiet: true })
  return true
}
