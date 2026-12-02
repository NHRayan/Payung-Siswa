// Author: Nahid Hasan Rayan (NHR)
'use client'
// Global error boundary: calm voice, retry, and client error reporting (opt-in events only).
import { useEffect } from 'react'
import { reportClientError } from '@/lib/telemetry'

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportClientError(error.message, window.location.pathname)
  }, [error])

  return (
    <html lang="en">
      <body style={{ margin: 0, background: 'var(--bg-canvas)', fontFamily: 'var(--font-sans)', color: 'var(--txt-primary)' }}>
        <div style={{ maxWidth: 480, margin: '0 auto', padding: 24, textAlign: 'start' }}>
          <h1 className="t-h2" style={{ marginBottom: 8 }}>Something went wrong</h1>
          <p style={{ fontSize: 16, lineHeight: 24, color: 'var(--txt-secondary)' }}>
            Your dates and choices are safe on this phone. Nothing was lost.
          </p>
          <button
            onClick={reset}
            style={{ marginTop: 16, minHeight: 48, padding: '0 24px', background: 'var(--brand)', color: 'var(--bg-canvas)', border: 'none', borderRadius: 6, fontSize: 16, cursor: 'pointer' }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
