// Author: Nahid Hasan Rayan (NHR)
'use client'
// Publish bookable times. Weekends are skipped by the database; booked times cannot be removed here.
import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { StatusChip } from '@/components/canopy/Canopy'
import { StaffShell } from '../StaffShell'
import { call, StaffError } from '../api'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'
import st from '@/styles/staff.module.css'

interface Data { types: { id: string; title: string; durationMin: number; role: string }[]; slots: { id: string; typeId: string; startsAt: string; capacity: number; reserved: number }[] }
const TIMES = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '14:00', '14:30', '15:00', '15:30', '16:00']
const day = (iso: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(iso))
const time = (iso: string) => new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(iso))
const todayKl = () => new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10)

function Availability() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['slots'], queryFn: () => call<Data>('/api/v1/staff/slots') })
  const [typeId, setTypeId] = useState('')
  const [from, setFrom] = useState(todayKl())
  const [days, setDays] = useState(5)
  const [times, setTimes] = useState<string[]>(['10:00', '10:30', '14:00', '14:30'])
  const [capacity, setCapacity] = useState(1)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const type = typeId || q.data?.types[0]?.id || ''

  async function act(fn: () => Promise<string>) {
    setBusy(true); setMsg(null)
    try { setMsg(await fn()); await qc.invalidateQueries({ queryKey: ['slots'] }) }
    catch (e) { setMsg(e instanceof StaffError ? e.message : 'Something went wrong. Try again.') }
    finally { setBusy(false) }
  }
  const publish = (e: FormEvent) => { e.preventDefault(); void act(async () => {
    const r = await call<{ created: number }>('/api/v1/staff/slots', { method: 'POST', body: JSON.stringify({ appointmentTypeId: type, from, days, times: [...times].sort(), capacity }) })
    return r.created ? `${r.created} times published. Students can book them now.` : 'No new times: they already exist or fall on a weekend.'
  }) }

  if (q.isPending) return <p className={ws.cardSub}>Loading…</p>
  if (q.error || !q.data) return <p className={ws.warn}>Availability could not load. Refresh the page.</p>
  if (q.data.types.length === 0) return <section className={ws.card}><p className={ws.cardSub}>No bookable service is linked to your role yet. Ask an admin.</p></section>

  const groups = new Map<string, Data['slots']>()
  for (const sl of q.data.slots.filter((x) => x.typeId === type)) groups.set(day(sl.startsAt), [...(groups.get(day(sl.startsAt)) ?? []), sl])

  return (
    <>
      <header className={ws.headText}>
        <h1 className={ws.title}>Availability</h1>
        <p className={ws.lead}>Publish the times students can book. Times are Kuala Lumpur time. Weekends are skipped.</p>
      </header>
      <div className={st.grid}>
        <section className={ws.card} aria-labelledby="upcoming">
          <h2 id="upcoming" className={ws.cardTitle}>Next 14 days</h2>
          {groups.size === 0 ? <p className={ws.cardSub}>No times published yet.</p> : [...groups].map(([d, list]) => (
            <div key={d} className={st.slotDay}>
              <h3>{d}</h3>
              <div className={st.times}>
                {list.map((sl) => (
                  <span key={sl.id} className={s.chip}>
                    {time(sl.startsAt)} <StatusChip tone={sl.reserved >= sl.capacity ? 'ok' : 'neutral'}>{sl.reserved}/{sl.capacity}</StatusChip>
                    {sl.reserved === 0 && (
                      <button type="button" aria-label={`Remove ${time(sl.startsAt)}`} disabled={busy} className={ws.linkBtn}
                        onClick={() => void act(async () => { await call(`/api/v1/staff/slots/${sl.id}`, { method: 'DELETE' }); return 'Time removed.' })}>
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </section>
        <form className={ws.card} onSubmit={publish} aria-labelledby="add">
          <h2 id="add" className={ws.cardTitle}>Add times</h2>
          <div className={st.formGrid}>
            <label className={s.field}><span className={s.label}>Service</span>
              <select className={s.input} value={type} onChange={(e) => setTypeId(e.target.value)}>
                {q.data.types.map((t) => <option key={t.id} value={t.id}>{t.title} ({t.durationMin} min)</option>)}
              </select></label>
            <label className={s.field}><span className={s.label}>Starting</span>
              <input type="date" className={s.input} value={from} min={todayKl()} onChange={(e) => setFrom(e.target.value)} /></label>
            <label className={s.field}><span className={s.label}>For how many days</span>
              <input type="number" className={s.input} min={1} max={14} value={days} onChange={(e) => setDays(Math.min(14, Math.max(1, Number(e.target.value) || 1)))} /></label>
            <label className={s.field}><span className={s.label}>Students per time</span>
              <input type="number" className={s.input} min={1} max={10} value={capacity} onChange={(e) => setCapacity(Math.min(10, Math.max(1, Number(e.target.value) || 1)))} /></label>
          </div>
          <fieldset className={s.field}><legend className={s.label}>Times</legend>
            <div className={st.times}>
              {TIMES.map((tm) => <button key={tm} type="button" className={s.chip} aria-pressed={times.includes(tm)}
                onClick={() => setTimes((v) => v.includes(tm) ? v.filter((x) => x !== tm) : [...v, tm])}>{tm}</button>)}
            </div>
          </fieldset>
          {msg && <p className={ws.cardSub} role="status">{msg}</p>}
          <button className={ws.btnPrimary} disabled={busy || times.length === 0}>Publish times</button>
        </form>
      </div>
    </>
  )
}

export function AvailabilityScreen() {
  return <StaffShell>{() => <Availability />}</StaffShell>
}
