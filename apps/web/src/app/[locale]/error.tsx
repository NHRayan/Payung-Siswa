// Author: Nahid Hasan Rayan (NHR)
'use client'
// Route-level error boundary inside the locale layout (keeps the shell and header).
import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { reportClientError } from '@/lib/telemetry'

export default function LocaleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('errors')
  useEffect(() => {
    reportClientError(error.message, window.location.pathname)
  }, [error])

  return (
    <div className="content">
      <div className="card" style={{ padding: 16 }}>
        <h1 className="t-h3" style={{ marginBottom: 8 }}>{t('INTERNAL')}</h1>
        <p className="t-body txt-secondary" style={{ marginBottom: 16 }}>
          Your dates and choices are safe on this phone. Nothing was lost.
        </p>
        <button className="btn btn-primary" onClick={reset}>Try again</button>
      </div>
    </div>
  )
}
