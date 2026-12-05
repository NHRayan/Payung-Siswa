// Author: Nahid Hasan Rayan (NHR)
'use client'
// Care now: a phone-first triage of where to go. Payung guides to care; it gives no medical advice.
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Phone, MapPin, ArrowLeft, Copy } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { EMERGENCY, ETIQA_HOSPITALS, HKL, hospitalMap, telHref } from '@/lib/campus'
import { OFFICE_HOURS, openState } from '@/lib/officeHours'
import { addCustomReminder } from '@/lib/repo'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

type Stage = 'danger' | 'emergency' | 'pkuOpen' | 'canWait' | 'waitOk' | 'hospital'

function nextMondayFrom(ms: number): string {
  const d = new Date(ms + 8 * 3_600_000)
  do d.setUTCDate(d.getUTCDate() + 1)
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6)
  return d.toISOString().slice(0, 10)
}

export function CareNowScreen() {
  const t = useTranslations('careNow')
  const [stage, setStage] = useState<Stage>('danger')
  const [now, setNow] = useState<number | null>(null)
  const [saved, setSaved] = useState(false)
  useEffect(() => setNow(Date.now()), [])
  const pku = OFFICE_HOURS.find((o) => o.id === 'pku')!
  const pkuOpen = now !== null && openState(pku, now).kind === 'open'
  const time = now ? new Intl.DateTimeFormat('en-GB', { weekday: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(now)) : ''
  const signs = t.raw('signs') as string[]
  const bring = t.raw('bring') as string[]
  const near = ETIQA_HOSPITALS.filter((h) => h.group === 'near' && !h.note).slice(0, 3)

  return (
    <div className={`${ws.page} ${s.care}`}>
      {stage === 'danger'
        ? <Link href="/medical" className={ws.linkBtn}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('back')}</Link>
        : <button type="button" className={ws.linkBtn} onClick={() => setStage('danger')}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('startOver')}</button>}

      {stage === 'danger' && (
        <>
          <h1 className={s.bigQ}>{t('q1')}</h1>
          <ul className={s.dangerList}>{signs.map((x) => <li key={x}>{x}</li>)}</ul>
          <div className={s.yesNo}>
            <button type="button" className={s.yes} onClick={() => setStage('emergency')}>{t('yes')}</button>
            <button type="button" className={s.no} onClick={() => setStage(pkuOpen ? 'pkuOpen' : 'canWait')}>{t('no')}</button>
          </div>
        </>
      )}

      {stage === 'emergency' && (
        <>
          <h1 className={s.bigQ}>{t('emergency.title')}</h1>
          <a href={`tel:${EMERGENCY.number}`} className={s.big999}><Phone size={28} aria-hidden="true" />999</a>
          <section className={ws.card}>
            <h2 className={ws.cardTitle}>{t('emergency.readOut')}</h2>
            <p className={ws.lead}>{EMERGENCY.address}</p>
            <button type="button" className={ws.btn} onClick={() => void navigator.clipboard?.writeText(EMERGENCY.address)}><Copy size={16} aria-hidden="true" />{t('copy')}</button>
          </section>
          <div className={s.actions}>
            <a href={telHref(EMERGENCY.pkuPhone)} className={ws.btn}><Phone size={16} aria-hidden="true" />{t('emergency.pku', { phone: EMERGENCY.pkuLabel })}</a>
            <a href={HKL.map} target="_blank" rel="noopener noreferrer" className={ws.btn}><MapPin size={16} aria-hidden="true" />{t('emergency.hkl')}</a>
          </div>
        </>
      )}

      {stage === 'pkuOpen' && (
        <>
          <p className={ws.date}>{time}</p>
          <h1 className={s.bigQ}>{t('pkuOpen.title')}</h1>
          <p className={ws.lead}>{t('pkuOpen.lead')}</p>
          <div className={s.actions}>
            <a href="https://maps.app.goo.gl/P1N26wC1gmkhV7QB6" target="_blank" rel="noopener noreferrer" className={ws.btnPrimary}><MapPin size={16} aria-hidden="true" />{t('directions')}</a>
            <a href={telHref(EMERGENCY.pkuPhone)} className={ws.btn}><Phone size={16} aria-hidden="true" />{EMERGENCY.pkuLabel}</a>
          </div>
        </>
      )}

      {stage === 'canWait' && (
        <>
          <p className={ws.date}>{time}</p>
          <h1 className={s.bigQ}>{t('canWait.title')}</h1>
          <p className={ws.lead}>{t('canWait.lead')}</p>
          <div className={s.yesNo}>
            <button type="button" className={s.no} onClick={() => setStage('waitOk')}>{t('canWait.yes')}</button>
            <button type="button" className={s.yes} onClick={() => setStage('hospital')}>{t('canWait.no')}</button>
          </div>
        </>
      )}

      {stage === 'waitOk' && now !== null && (
        <>
          <h1 className={s.bigQ}>{t('waitOk.title')}</h1>
          <p className={ws.lead}>{t('waitOk.lead')}</p>
          <button type="button" className={ws.btnPrimary} disabled={saved} onClick={() => { addCustomReminder({ date: nextMondayFrom(now), time: '07:30', note: t('waitOk.note') }); setSaved(true) }}>
            {saved ? t('waitOk.saved') : t('waitOk.remind')}
          </button>
          <p className={ws.cardSub}>{t('waitOk.worse')}</p>
        </>
      )}

      {stage === 'hospital' && (
        <>
          <h1 className={s.bigQ}>{t('hospital.title')}</h1>
          <ul className={s.hospitals}>
            {near.map((h) => (
              <li key={h.name} className={s.hospital}>
                <span className={s.hospitalName}>{h.name}</span>
                <span className={s.hospitalMeta}>{h.address} · {h.deposit ? t('hospital.deposit', { amount: h.deposit }) : t('hospital.noDeposit')}</span>
                <div className={s.actions}>
                  <a href={telHref(h.phone)} className={ws.btnPrimary}><Phone size={16} aria-hidden="true" />{h.phone}</a>
                  <a href={hospitalMap(h.name)} target="_blank" rel="noopener noreferrer" className={ws.btn}><MapPin size={16} aria-hidden="true" />{t('directions')}</a>
                </div>
              </li>
            ))}
          </ul>
          <section className={ws.card}>
            <h2 className={ws.cardTitle}>{t('hospital.bring')}</h2>
            <ul className={s.dangerList}>{bring.map((x) => <li key={x}>{x}</li>)}</ul>
            <p className={ws.cardSub}>{t('hospital.etiqaOnly')}</p>
          </section>
        </>
      )}

      <p className={ws.source}>{t('footer')}</p>
    </div>
  )
}
