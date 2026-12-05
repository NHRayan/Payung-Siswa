// Author: Nahid Hasan Rayan (NHR)
'use client'
// The interactive parts of the landing page: try your own expiry date, live office status, and a
// short Ask NHR exchange. Everything is computed in the browser; nothing is sent or saved.
import { useEffect, useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Check } from 'lucide-react'
import { renewalDates, renewalCountdown, klDateFromEpochMs, isValidDay } from '@payung/engine'
import { dayLabel } from '@/lib/format'
import { OFFICE_HOURS, openState } from '@/lib/officeHours'
import s from '@/styles/landing.module.css'

const RULE = ['start', 'target', 'last'] as const
const KEY = { start: 'start', target: 'target', last: 'lastDay' } as const

export function DateTry() {
  const t = useTranslations('home4.try')
  const locale = useLocale()
  const [expiry, setExpiry] = useState('')
  const [today, setToday] = useState<string | null>(null)
  useEffect(() => setToday(klDateFromEpochMs(Date.now())), [])
  const result = useMemo(() => {
    if (!today || !isValidDay(expiry)) return null
    const d = renewalDates(expiry)
    return { d, c: renewalCountdown(d, today) }
  }, [expiry, today])
  const days = (iso: string) => (today ? Math.round((Date.parse(iso) - Date.parse(today)) / 86_400_000) : 0)

  return (
    <div className={s.try}>
      <label className={s.tryField}>
        <span>{t('label')}</span>
        <input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className={s.tryInput} />
      </label>
      <ol className={s.timeline} aria-live="polite">
        {RULE.map((k, i) => {
          const date = result ? result.d[KEY[k]] : null
          const n = date ? days(date) : null
          return (
            <li key={`${k}-${expiry}`} className={`${s[`tl${i}` as 'tl0']} ${result ? s.tryOn : ''}`}>
              <span className={s.dot} aria-hidden="true" />
              <span className={s.when}>{date ? dayLabel(date, locale, { year: true }) : t(`${k}.when`)}</span>
              <span className={s.what}>{t(`${k}.what`)}</span>
              {n !== null && <span className={s.inDays}>{n >= 0 ? t('inDays', { n }) : t('passed')}</span>}
            </li>
          )
        })}
      </ol>
      <p className={s.fine}>{result?.c.phase === 'expired' ? t('expired') : t('source')}</p>
    </div>
  )
}

const LIVE = ['utm-international', 'mjiit-office', 'pku'] as const

export function LiveOffices() {
  const t = useTranslations('home4.live')
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => { setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(id) }, [])
  return (
    <ul className={s.live}>
      {LIVE.map((id) => {
        const st = now ? openState(OFFICE_HOURS.find((o) => o.id === id)!, now) : null
        return (
          <li key={id}>
            <span className={`${s.pulse} ${st?.kind === 'open' ? s.pulseOn : st?.kind === 'emergency' ? s.pulseWarn : ''}`} aria-hidden="true" />
            <span>{t(`names.${id}`)}</span>
            <span className={s.liveState}>{!st ? '·' : st.kind === 'open' ? t('openUntil', { time: st.until }) : st.kind === 'emergency' ? t('emergency') : t('closed')}</span>
          </li>
        )
      })}
    </ul>
  )
}

export function AskDemo() {
  const t = useTranslations('home4.askDemo')
  const pairs = t.raw('pairs') as { q: string; a: string }[]
  const [i, setI] = useState(0)
  const [typed, setTyped] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setTyped(999); return }
    const pair = pairs[i]!
    if (typed < pair.a.length) { const id = setTimeout(() => setTyped((n) => n + 2), 22); return () => clearTimeout(id) }
    const id = setTimeout(() => { setI((n) => (n + 1) % pairs.length); setTyped(0) }, 3800)
    return () => clearTimeout(id)
  }, [typed, i, pairs])
  const pair = pairs[i]!
  return (
    <div className={s.ask} aria-live="off">
      <p className={s.askQ}>{pair.q}</p>
      <p className={s.askA}>{pair.a.slice(0, typed)}<span className={s.caret} aria-hidden="true" /></p>
    </div>
  )
}

export function TickList() {
  const t = useTranslations('home4.ticks')
  const items = t.raw('items') as string[]
  const [n, setN] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(items.length); return }
    const id = setInterval(() => setN((v) => (v >= items.length ? 0 : v + 1)), 900)
    return () => clearInterval(id)
  }, [items.length])
  return (
    <ul className={s.ticks}>
      {items.map((x, k) => (
        <li key={x} className={k < n ? s.tickDone : undefined}><span className={s.tickBox} aria-hidden="true">{k < n && <Check size={12} strokeWidth={3} />}</span>{x}</li>
      ))}
    </ul>
  )
}
