// Author: Nahid Hasan Rayan (NHR)
'use client'
// Medical: emergency first, then the campus health centre, then panel hospitals for the insurer.
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Phone, MapPin, ExternalLink, Siren, HeartPulse } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { StatusChip } from '@/components/canopy/Canopy'
import { EMERGENCY, PKU_FORM, PANEL_SOURCE, ETIQA_HOSPITALS, HKL, hospitalMap, telHref } from '@/lib/campus'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

const INSURERS = ['etiqa', 'greatEastern', 'pacific'] as const
const GROUPS = ['near', 'general', 'specialist'] as const

export function MedicalScreen() {
  const t = useTranslations('medical')
  const [insurer, setInsurer] = useState<(typeof INSURERS)[number]>('etiqa')
  const bring = t.raw('bring.items') as string[]

  return (
    <div className={ws.page}>
      <header className={ws.headText}>
        <h1 className={ws.title}>{t('title')}</h1>
      </header>

      <section className={s.sos} aria-labelledby="sos">
        <h2 id="sos" className="sr-only">{t('sos.label')}</h2>
        <p><strong>{t('sos.title')}</strong> {t('sos.body', { phone: EMERGENCY.pkuLabel })}</p>
        <div className={s.actions}>
          <Link href="/medical/now" className={s.sosBtn}><HeartPulse size={18} aria-hidden="true" />{t('sos.careNow')}</Link>
          <a href={`tel:${EMERGENCY.number}`} className={`${s.sosBtn} ${s.sosGhost}`}><Siren size={18} aria-hidden="true" />{t('sos.call999')}</a>
          <a href={telHref(EMERGENCY.pkuPhone)} className={`${s.sosBtn} ${s.sosGhost}`}><Phone size={18} aria-hidden="true" />{t('sos.callPku')}</a>
        </div>
      </section>

      <div className={ws.grid}>
        <section className={ws.card} aria-labelledby="pku">
          <div className={ws.cardHead}>
            <h2 id="pku" className={ws.cardTitle}>{t('pku.title')}</h2>
            <StatusChip tone="info">{t('pku.free')}</StatusChip>
          </div>
          <p className={ws.cardSub}>{t('pku.where')}</p>
          <dl className={s.hours}>
            <dt>{t('pku.monFri')}</dt><dd>8:00–5:00</dd>
            <dt>{t('pku.weekend')}</dt><dd>{t('pku.closed')}</dd>
            <dt>{t('pku.emergency')}</dt><dd>{t('pku.emergency24')}</dd>
          </dl>
          <p className={ws.cardSub}>{t('pku.services')}</p>
          <div className={s.actions}>
            <a href={telHref(EMERGENCY.pkuPhone)} className={ws.btnPrimary}><Phone size={16} aria-hidden="true" />{EMERGENCY.pkuLabel}</a>
            <a href="https://maps.app.goo.gl/P1N26wC1gmkhV7QB6" target="_blank" rel="noopener noreferrer" className={ws.btn}><MapPin size={16} aria-hidden="true" />{t('directions')}</a>
            <a href={PKU_FORM} target="_blank" rel="noopener noreferrer" className={ws.btn}>{t('pku.form')}<ExternalLink size={14} aria-hidden="true" /></a>
          </div>
        </section>

        <section className={ws.card} aria-labelledby="bring">
          <h2 id="bring" className={ws.cardTitle}>{t('bring.title')}</h2>
          <ul className={s.dangerList}>{bring.map((b) => <li key={b}>{b}</li>)}</ul>
          <p className={ws.cardSub}>{t('bring.claim')}</p>
        </section>

        <section className={`${ws.card} ${ws.span}`} aria-labelledby="panel">
          <h2 id="panel" className={ws.cardTitle}>{t('panel.title')}</h2>
          <p className={ws.cardSub}>{t('panel.lead')}</p>
          <div className={s.chips} role="group" aria-label={t('panel.insurer')}>
            {INSURERS.map((k) => <button key={k} type="button" className={s.chip} aria-pressed={insurer === k} onClick={() => setInsurer(k)}>{t(`insurers.${k}`)}</button>)}
          </div>
          {insurer !== 'etiqa' ? (
            <p className={ws.warn}>{t('panel.notLoaded')}</p>
          ) : GROUPS.map((g) => (
            <div key={g} className={s.field}>
              <h3 className={s.label}>{t(`groups.${g}`)}</h3>
              <ul className={s.hospitals}>
                {ETIQA_HOSPITALS.filter((h) => h.group === g).map((h) => (
                  <li key={h.name} className={s.hospital}>
                    <div className={s.hospitalTop}>
                      <span>
                        <span className={s.hospitalName}>{h.name}</span>
                        <span className={s.hospitalMeta}>{' '}{h.note ? `· ${t(`notes.${h.note}`)}` : ''}</span>
                      </span>
                      <StatusChip tone={h.deposit ? 'soon' : 'ok'}>{h.deposit ? t('deposit', { amount: h.deposit }) : t('noDeposit')}</StatusChip>
                    </div>
                    <span className={s.hospitalMeta}>{h.address}</span>
                    <div className={s.actions}>
                      <a href={telHref(h.phone)} className={ws.btn}><Phone size={16} aria-hidden="true" />{h.phone}</a>
                      <a href={hospitalMap(h.name)} target="_blank" rel="noopener noreferrer" className={ws.btn}><MapPin size={16} aria-hidden="true" />{t('directions')}</a>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className={ws.source}>{t('panel.gov', { name: HKL.name })} <a href={HKL.map} target="_blank" rel="noopener noreferrer">{t('directions')}</a></p>
          <p className={ws.source}>{t('panel.source')} <a href={PANEL_SOURCE} target="_blank" rel="noopener noreferrer">EMGS 2025</a>. {t('panel.check')}</p>
        </section>
      </div>
    </div>
  )
}
