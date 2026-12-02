// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useQuery } from '@tanstack/react-query'
import type { Config } from '@payung/contract'

export function OverviewScreen() {
  const config = useQuery<Config, Error>({
    queryKey: ['config'],
    queryFn: async () => {
      const res = await fetch('/api/v1/config')
      if (!res.ok) throw new Error('unavailable')
      return res.json()
    },
    retry: false,
    refetchInterval: 60_000,
  })

  const kpi = [
    { label: 'Rules version', value: config.data ? `v${config.data.ruleSetVersion}` : '—' },
    { label: 'Kit version', value: config.data ? `v${config.data.kitVersion}` : '—' },
    { label: 'Contract', value: config.data?.contractVersion ?? '—' },
    { label: 'Maintenance', value: config.data ? (config.data.maintenance ? 'on' : 'off') : '—' },
    { label: 'Accounts required', value: config.data ? (config.data.accountsRequired ? 'yes' : 'no') : '—' },
    { label: 'Release', value: config.data?.releaseSha ?? '—' },
  ]

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: 24 }}>
      <h1 className="t-h2" style={{ marginBottom: 16 }}>Overview</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
        {kpi.map((k) => (
          <div key={k.label} className="card" style={{ padding: 16 }}>
            <p className="t-kicker" style={{ margin: 0 }}>{k.label}</p>
            <p className="t-h3 t-mono" style={{ margin: '8px 0 0' }}>{k.value}</p>
          </div>
        ))}
      </div>

      {!config.data && !config.isLoading && (
        <div className="card" style={{ padding: 16, marginTop: 16 }}>
          <p className="t-h3" style={{ marginBottom: 4 }}>API unavailable</p>
          <p className="t-small txt-secondary">
            The admin surface reads from the API routes. Connect the database or run the API with mocks to see live values.
          </p>
        </div>
      )}

      <h2 className="t-h3" style={{ margin: '24px 0 8px' }}>Recent job runs</h2>
      <div className="card" style={{ padding: 16 }}>
        <p className="t-small txt-secondary">Cron tick, link health and verification jobs report here once the scheduler runs.</p>
      </div>

      <h2 className="t-h3" style={{ margin: '24px 0 8px' }}>Errors</h2>
      <div className="card" style={{ padding: 16 }}>
        <p className="t-small txt-secondary">Client and server errors, grouped, with resolve actions — behind MFA step-up per the design system.</p>
      </div>
    </div>
  )
}
