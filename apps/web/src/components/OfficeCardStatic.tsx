// Author: Nahid Hasan Rayan (NHR)
import { MapPin } from 'lucide-react'
import { pick, type Office } from '@payung/contract'
import { StatusPill } from '@/components/PillsStatus'

export function OfficeCardStatic({ office, locale }: { office: Office; locale: string }) {
  return (
    <div className={`card${office.status === 'needs_verification' ? ' hatch-bg' : ''}`} style={{ padding: 16, marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <h2 className="t-h3" style={{ margin: 0 }}>{pick(office.name, locale as 'en')}</h2>
        <StatusPill status={office.status} />
      </div>
      <p className="t-small txt-secondary" style={{ marginTop: 4 }}>
        {[office.building, office.floor ? `Level ${office.floor}` : null].filter(Boolean).join(' · ')}
      </p>
      <ul className="t-small txt-secondary" style={{ margin: '12px 0', paddingInlineStart: 20 }}>
        {office.services.map((s, i) => <li key={i}>{pick(s, locale as 'en')}</li>)}
      </ul>
      <a href={office.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost" style={{ gap: 6 }}>
        <MapPin size={18} strokeWidth={1.5} aria-hidden="true" />
        <span className="t-small">Open in Maps</span>
      </a>
      <p className="t-caption txt-muted" style={{ marginTop: 8 }}>
        {office.hours ? pick(office.hours, locale as 'en') : 'Hours to be confirmed'}
      </p>
    </div>
  )
}
