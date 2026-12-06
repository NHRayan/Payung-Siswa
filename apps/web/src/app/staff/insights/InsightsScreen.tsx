// Author: Nahid Hasan Rayan (NHR)
'use client'
// Control Room: today's work, two weeks of activity, Ask NHR quality and live system health.
import { useQuery } from '@tanstack/react-query'
import { StaffShell } from '../StaffShell'
import { call, klTime, type Status } from '../api'
import type { Insights } from '@/lib/server/insights'
import ws from '@/styles/workspace.module.css'
import c from '@/styles/control.module.css'

const fmt = (n: number | null, unit = '') => (n === null ? '—' : `${n}${unit}`)

function Kpi({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: 'urgent' | 'good' }) {
  return (
    <div className={c.kpi} data-tone={tone}>
      <span className={c.kpiLabel}>{label}</span>
      <span className={c.kpiValue}>{value}</span>
      {note && <span className={c.kpiNote}>{note}</span>}
    </div>
  )
}

/** Grouped bars for 14 days: accounts, questions, requests. Plain SVG with design tokens. */
function ActivityChart({ days }: { days: Insights['days'] }) {
  const series = [
    { key: 'questions' as const, label: 'Ask NHR questions', color: 'var(--jade)' },
    { key: 'requests' as const, label: 'Requests', color: 'var(--rain)' },
    { key: 'accounts' as const, label: 'New accounts', color: 'var(--drizzle)' },
  ]
  const max = Math.max(1, ...days.flatMap((d) => series.map((s) => d[s.key])))
  const W = 700, H = 200, pad = { l: 28, r: 8, t: 10, b: 26 }
  const group = (W - pad.l - pad.r) / days.length
  const bw = Math.max(3, (group - 6) / series.length)
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max)
  const ticks = [0, Math.ceil(max / 2), max]
  return (
    <figure className={c.chart}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Activity over 14 days. Peak ${max} per day.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className={c.gridLine} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className={c.axis}>{t}</text>
          </g>
        ))}
        {days.map((d, i) => (
          <g key={d.day}>
            {series.map((s, k) => {
              const v = d[s.key]
              const top = y(v)
              return <rect key={s.key} x={pad.l + i * group + 3 + k * bw} y={top} width={bw - 1} height={Math.max(0, H - pad.b - top)} rx={2} fill={s.color}><title>{`${d.day}: ${v} ${s.label.toLowerCase()}`}</title></rect>
            })}
            {(i % 2 === 0 || days.length <= 7) && <text x={pad.l + i * group + group / 2} y={H - 8} textAnchor="middle" className={c.axis}>{d.day.slice(8)}</text>}
          </g>
        ))}
      </svg>
      <figcaption className={c.legend}>
        {series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label}</span>)}
      </figcaption>
    </figure>
  )
}

function Health({ h }: { h: Insights['health'] }) {
  const rows: Array<[string, 'ok' | 'warn' | 'off', string]> = [
    ['Database', h.db.ok ? 'ok' : 'warn', `${h.db.latencyMs} ms`],
    ['Scheduled jobs', !h.cron ? 'warn' : h.cron.ageHours > 3 ? 'warn' : h.cron.ok ? 'ok' : 'warn', h.cron ? `${klTime(h.cron.at)} · ${h.cron.ok ? 'all steps ok' : 'a step failed'}` : 'no run recorded'],
    ['Ask NHR AI', h.ai.configured ? (h.ai.usedToday >= h.ai.cap ? 'warn' : 'ok') : 'off', h.ai.configured ? `${h.ai.usedToday} of ${h.ai.cap} calls today` : 'offline engine only'],
    ['Reminders', h.push.configured ? 'ok' : 'off', h.push.configured ? `${h.push.devices} devices · ${h.push.sent7d} sent this week` : 'VAPID keys not set'],
    ['Email', h.mail === 'none' ? 'off' : 'ok', h.mail === 'none' ? 'not used (no account emails)' : h.mail],
    ['Release', 'ok', h.release],
  ]
  return (
    <ul className={c.health}>
      {rows.map(([name, state, detail]) => (
        <li key={name}><span className={c.dot} data-state={state} aria-hidden="true" /><span className={c.hName}>{name}</span><span className={c.hDetail}>{detail}</span><span className="sr-only">{state}</span></li>
      ))}
    </ul>
  )
}

function Control({ me }: { me: Status }) {
  const q = useQuery({ queryKey: ['insights'], enabled: me.isAdmin, queryFn: () => call<Insights>('/api/v1/admin/insights'), refetchInterval: 60_000 })
  if (!me.isAdmin) return <section className={ws.card}><p className={ws.cardSub}>Only admins can open the Control Room.</p></section>
  if (q.isPending) return <p className={ws.cardSub}>Loading…</p>
  if (q.error || !q.data) return <p className={ws.warn}>The Control Room could not load. Refresh the page.</p>
  const d = q.data
  const k = d.kpis
  return (
    <>
      <header className={ws.headText}>
        <h1 className={ws.title}>Control Room</h1>
        <p className={ws.lead}>What needs a person, how students are using Payung, and whether everything is healthy. Updated {klTime(d.generatedAt)}.</p>
      </header>

      <section className={c.kpis} aria-label="Key numbers">
        <Kpi label="Accounts" value={String(k.accounts)} note={`${k.newAccounts7d} new this week`} />
        <Kpi label="Active this week" value={String(k.active7d)} />
        <Kpi label="Open requests" value={String(k.openRequests)} note={k.overdueRequests ? `${k.overdueRequests} over 24 h` : 'none overdue'} tone={k.overdueRequests ? 'urgent' : undefined} />
        <Kpi label="Median first reply" value={fmt(k.medianFirstReplyHours, ' h')} note="last 30 days" />
        <Kpi label="Ask NHR questions" value={String(k.questions7d)} note={k.aiShare === null ? 'this week' : `${k.aiShare}% answered by AI`} />
        <Kpi label="Helpful answers" value={fmt(k.helpfulRate, '%')} note={k.helpfulRate === null ? `needs 5 votes (${k.feedbackCount} so far)` : `${k.feedbackCount} votes, 30 days`} tone={k.helpfulRate !== null && k.helpfulRate >= 80 ? 'good' : undefined} />
      </section>

      <div className={c.split}>
        <section className={ws.card} aria-labelledby="attn">
          <h2 id="attn" className={ws.cardTitle}>Needs attention</h2>
          {d.attention.length === 0 ? <p className={ws.cardSub}>Nothing needs you right now.</p> : (
            <ul className={c.attn}>
              {d.attention.map((a) => (
                <li key={a.title} data-level={a.level}>
                  <strong>{a.title}</strong><span>{a.detail}</span>
                  {a.href && <a href={a.href} className={ws.linkBtn}>Open</a>}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={ws.card} aria-labelledby="health">
          <h2 id="health" className={ws.cardTitle}>System health</h2>
          <Health h={d.health} />
        </section>
      </div>

      <section className={ws.card} aria-labelledby="activity">
        <h2 id="activity" className={ws.cardTitle}>Last 14 days</h2>
        <ActivityChart days={d.days} />
      </section>

      <section className={ws.card} aria-labelledby="ask">
        <h2 id="ask" className={ws.cardTitle}>Ask NHR quality</h2>
        <p className={ws.cardSub}>Questions are never stored. These counts show how answers were produced and what students ask about.</p>
        <div className={c.askGrid}>
          <Kpi label="Questions, 14 days" value={String(d.ask.calls14d)} />
          <Kpi label="AI answers" value={String(d.ask.ai)} />
          <Kpi label="Offline answers" value={String(d.ask.offline)} note={d.ask.providerErrors ? `${d.ask.providerErrors} after a provider error` : undefined} />
          <Kpi label="Marked not helpful" value={String(d.ask.unhelpful14d)} />
        </div>
        {d.ask.byIntent.length > 0 && (
          <ul className={c.bars} aria-label="Topics asked about">
            {d.ask.byIntent.map((t) => {
              const top = d.ask.byIntent[0]!.n || 1
              return <li key={t.intent}><span className={c.barLabel}>{t.intent}</span><span className={c.barTrack}><span className={c.barFill} style={{ width: `${Math.round((t.n / top) * 100)}%` }} /></span><span className={c.barN}>{t.n}</span></li>
            })}
          </ul>
        )}
      </section>
    </>
  )
}

export function InsightsScreen() {
  return <StaffShell>{(me) => <Control me={me} />}</StaffShell>
}
