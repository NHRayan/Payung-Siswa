// Author: Nahid Hasan Rayan (NHR)
'use client'
// Help /help — task grid → office cards, search, contact form, emergency strip.
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { CalendarCheck, IdCard, HeartPulse, BookUser, Stethoscope, Search as SearchIcon, MapPin, Phone, Mail, ExternalLink } from 'lucide-react'
import { pick, type HelpTask, type Office, type FaqItem } from '@payung/contract'
import { Link } from '@/i18n/navigation'
import { api } from '@/lib/api'
import { useOffline } from '@/components/Offline'
import { StatusPill } from '@/components/Pills'
import { Sheet } from '@/components/Sheet'
import { useToast } from '@/components/Toast'
import { ContactForm } from './ContactForm'
import { SearchBox } from './SearchBox'
import { track } from '@/lib/telemetry'

const TASK_ICONS: Record<string, typeof CalendarCheck> = {
  renew_student_pass: CalendarCheck,
  renew_passport: BookUser,
  renew_insurance: HeartPulse,
  renew_ikad: IdCard,
  medical_checkup: Stethoscope,
  general_enquiry: SearchIcon,
}

export function HelpScreen() {
  const t = useTranslations('help')
  const locale = useLocale()
  const { offline } = useOffline()
  const [selected, setSelected] = useState<HelpTask | null>(null)

  const tasks = useQuery({ queryKey: ['tasks'], queryFn: () => api.tasks(), staleTime: 5 * 60_000 })
  const offices = useQuery({ queryKey: ['offices'], queryFn: () => api.offices(), staleTime: 5 * 60_000 })

  return (
    <div className="content">
      <h1 className="t-h1" style={{ marginBottom: 16 }}>{t('title')}</h1>

      <SearchBox />

      <p className="t-h3" style={{ margin: '24px 0 8px' }}>{t('tasksTitle')}</p>

      {tasks.isLoading && (
        <div className="card" style={{ padding: 16 }} aria-busy="true">
          <div className="skeleton-line" />
          <div className="skeleton-line w60" />
        </div>
      )}

      {tasks.data && (
        <div className="type-grid" style={{ gridTemplateColumns: '1fr 1fr' }} role="group" aria-label={t('tasksTitle')}>
          {tasks.data.map((task) => {
            const Icon = TASK_ICONS[task.id] ?? CalendarCheck
            return (
              <button key={task.id} className="type-card card" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }} onClick={() => setSelected(task)}>
                <Icon size={22} strokeWidth={1.5} aria-hidden="true" style={{ color: 'var(--brand)' }} />
                <span className="t-small" style={{ fontWeight: 500 }}>{pick(task.title, locale as 'en')}</span>
                <span className="t-caption txt-muted">{pick(task.summary, locale as 'en')}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Emergency strip — straight escalation, no fine math. */}
      <div style={{ marginTop: 32 }}>
        <p className="t-h3" style={{ marginBottom: 8 }}>{t('emergency.title')}</p>
        <div style={{ display: 'grid', gap: 8, gridTemplateColumns: '1fr 1fr' }}>
          <a href="tel:+60321801755" className="btn btn-ghost" style={{ gap: 6 }}>
            <Phone size={18} strokeWidth={1.5} aria-hidden="true" />
            <span className="t-small">{t('emergency.health')}</span>
          </a>
          <a href="tel:+60321801755" className="btn btn-ghost" style={{ gap: 6 }}>
            <Phone size={18} strokeWidth={1.5} aria-hidden="true" />
            <span className="t-small">{t('emergency.security')}</span>
          </a>
        </div>
      </div>

      <FaqSection />

      <ContactForm />

      <Sheet open={!!selected} onClose={() => setSelected(null)} title={selected ? pick(selected.title, locale as 'en') : ''}>
        {selected && (
          <div>
            <p className="t-body txt-secondary" style={{ marginBottom: 16 }}>{pick(selected.summary, locale as 'en')}</p>

            {selected.kitIds.length > 0 && (
              <>
                <p className="t-kicker" style={{ margin: '16px 0 8px' }}>Kit</p>
                {selected.kitIds.map((id) => (
                  <Link key={id} href={`/kit/${id}`} className='btn btn-secondary btn-full' style={{ marginBottom: 8 }}>
                    {id}
                  </Link>
                ))}
              </>
            )}

            {offices.data && (
              <>
                <p className="t-kicker" style={{ margin: '16px 0 8px' }}>Offices</p>
                {offices.data
                  .filter((o) => selected.officeIds.includes(o.id))
                  .map((o) => <OfficeCard key={o.id} office={o} />)}
              </>
            )}
          </div>
        )}
      </Sheet>
    </div>
  )
}

export function OfficeCard({ office }: { office: Office }) {
  const t = useTranslations('help')
  const tc = useTranslations('common')
  const locale = useLocale()
  const { offline } = useOffline()

  return (
    <div className={`card${office.status === 'needs_verification' ? ' hatch-bg' : ''}`} style={{ padding: 16, marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <h3 className="t-h3" style={{ margin: 0 }}>{pick(office.name, locale as 'en')}</h3>
        <StatusPill status={office.status} />
      </div>
      <p className="t-small txt-secondary" style={{ marginTop: 4 }}>
        {[office.building, office.floor ? `Level ${office.floor}` : null].filter(Boolean).join(' · ')}
      </p>
      <ul className="t-small txt-secondary" style={{ margin: '12px 0', paddingInlineStart: 20 }}>
        {office.services.map((s, i) => <li key={i}>{pick(s, locale as 'en')}</li>)}
      </ul>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {!offline && (
          <a href={office.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost" style={{ gap: 6 }} onClick={() => track('map_open', { office: office.id })}>
            <MapPin size={18} strokeWidth={1.5} aria-hidden="true" />
            <span className="t-small">{t('openMaps')}</span>
          </a>
        )}
        {offline && <p className="t-caption txt-muted">{tc('needsInternet')}</p>}
      </div>
      <p className="t-caption txt-muted" style={{ marginTop: 8 }}>
        {office.hours ? pick(office.hours, locale as 'en') : t('hours')}
      </p>
    </div>
  )
}


// FAQ items with anchors the per-locale search index links to (/help#{faq.id}).
function FaqSection() {
  const locale = useLocale()
  const faq = useQuery({
    queryKey: ['faq'],
    queryFn: async (): Promise<FaqItem[]> => {
      // The knowledge pack carries the faq items (draft answers dropped to null).
      const pack = await api.knowledge()
      return pack.faq
    },
    staleTime: 5 * 60_000,
  })

  if (!faq.data?.length) return null

  return (
    <section>
      <p className="t-h3" style={{ margin: '24px 0 8px' }}>FAQ</p>
      {faq.data.map((f) => (
        <div key={f.id} id={f.id} className="card" style={{ padding: 16, marginBottom: 8, scrollMarginTop: 72 }}>
          <p className="t-body" style={{ fontWeight: 500 }}>{pick(f.topic, locale as 'en')}</p>
          <p className="t-small txt-secondary" style={{ marginTop: 4 }}>
            {f.answer ? pick(f.answer, locale as 'en') : pick(f.question, locale as 'en')}
          </p>
        </div>
      ))}
    </section>
  )
}
