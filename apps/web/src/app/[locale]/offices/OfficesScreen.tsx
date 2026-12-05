// Author: Nahid Hasan Rayan (NHR)
'use client'
// Offices: who handles what, hours, a live open or closed state in Kuala Lumpur time, and one tap to act.
import { Fragment, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Phone, Mail, MapPin, Globe } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { StatusChip } from '@/components/canopy/Canopy'
import { OFFICES, telHref } from '@/lib/campus'
import { OFFICE_HOURS, openState, shortTime } from '@/lib/officeHours'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

const ACTION_HREF = { book: '/requests/new', letter: '/requests/new/letter', care: '/medical', software: '/academic', society: '/requests/new' } as const

export function OfficesScreen() {
  const t = useTranslations('offices2')
  const th = useTranslations('home2')
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  const days = th.raw('days') as string[]

  return (
    <div className={ws.page}>
      <header className={ws.headText}>
        <h1 className={ws.title}>{t('title')}</h1>
        <p className={ws.lead}>{t('lead')}</p>
      </header>
      <div className={s.offices}>
        {OFFICES.map((o) => {
          const hours = OFFICE_HOURS.find((h) => h.id === o.id)
          const st = hours && now !== null ? openState(hours, now) : null
          return (
            <article key={o.id} className={s.office} aria-labelledby={`o-${o.id}`}>
              <div className={s.officeHead}>
                <div>
                  <h2 id={`o-${o.id}`} className={s.officeName}>{t(`names.${o.id}`)}</h2>
                  <p className={s.officeLoc}>{o.location}</p>
                </div>
                {st && (
                  <StatusChip tone={st.kind === 'open' ? 'ok' : st.kind === 'emergency' ? 'soon' : 'neutral'}>
                    {st.kind === 'open' ? th('open.open') : st.kind === 'emergency' ? th('open.emergency') : th('open.closed')}
                  </StatusChip>
                )}
              </div>
              {st && (
                <p className={ws.cardSub}>
                  {st.kind === 'open' ? th('open.until', { time: shortTime(st.until) })
                    : st.kind === 'closed' && st.sameDay ? th('open.later', { time: shortTime(st.opensAt) })
                    : th('open.opens', { day: days[st.opensDay]!, time: shortTime(st.opensAt) })}
                </p>
              )}
              <div className={s.tags}>{o.services.map((k) => <span key={k} className={s.tag}>{t(`services.${k}`)}</span>)}</div>
              <dl className={s.hours}>
                {o.hours.map(([d, h]) => (
                  <Fragment key={d}>
                    <dt>{t(`days.${d}`)}</dt>
                    <dd>{h === 'closed' ? t('closed') : h === 'emergency24' ? t('emergency24') : h === 'byRep' ? t('byRep') : h}</dd>
                  </Fragment>
                ))}
              </dl>
              <div className={s.actions}>
                {o.action && <Link href={ACTION_HREF[o.action]} className={ws.btnPrimary}>{t(`actions.${o.action}`)}</Link>}
                {o.phone && <a href={telHref(o.phone)} className={ws.btn}><Phone size={16} aria-hidden="true" />{o.phoneLabel}</a>}
                {o.email && <a href={`mailto:${o.email}`} className={ws.btn}><Mail size={16} aria-hidden="true" />{t('email')}</a>}
                {o.map && <a href={o.map} target="_blank" rel="noopener noreferrer" className={ws.btn}><MapPin size={16} aria-hidden="true" />{t('directions')}</a>}
                {o.web && <a href={o.web} target="_blank" rel="noopener noreferrer" className={ws.btn}><Globe size={16} aria-hidden="true" />{t('website')}</a>}
              </div>
            </article>
          )
        })}
      </div>
      <p className={ws.source}>{t('note')}</p>
    </div>
  )
}
