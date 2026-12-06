// Author: Nahid Hasan Rayan (NHR)
'use client'
// Control Room: today's work, two weeks of activity, Ask NHR quality and live system health.
import { useQuery } from '@tanstack/react-query'
import { StaffShell } from '../StaffShell'
import { call, ago, klTime, type Status } from '../api'
import type { Insights } from '@/lib/server/insights'
import type { Activity } from '@/lib/server/people'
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

const ROLE: Record<string, string> = { admin: 'Admin', iss: 'Society rep', utm_staff: 'UTM staff', student: 'Student' }

/** Daily active people for 14 days: one bar per KL day. */
function DailyActive({ daily }: { daily: Activity['daily'] }) {
  const max = Math.max(1, ...daily.map((d) => d.active))
  const W = 700, H = 160, pad = { l: 28, r: 8, t: 10, b: 26 }
  const step = (W - pad.l - pad.r) / Math.max(1, daily.length)
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max)
  return (
    <figure className={c.chart}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Daily active people over 14 days. Peak ${max}.`}>
        {[0, Math.ceil(max / 2), max].map((t) => (
          <g key={t}><line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className={c.gridLine} /><text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className={c.axis}>{t}</text></g>
        ))}
        {daily.map((d, i) => {
          const top = y(d.active)
          return (
            <g key={d.day}>
              <rect x={pad.l + i * step + step * 0.2} y={top} width={step * 0.6} height={Math.max(0, H - pad.b - top)} rx={3} className={c.barActive}><title>{`${d.day}: ${d.active} active`}</title></rect>
              {(i % 2 === 1 || i === daily.length - 1) && <text x={pad.l + i * step + step / 2} y={H - 8} textAnchor="middle" className={c.axis}>{d.day.slice(8)}</text>}
            </g>
          )
        })}
      </svg>
    </figure>
  )
}

function People({ a }: { a: Activity }) {
  return (
    <section className={ws.card} aria-labelledby="people">
      <div className={c.cardHead}>
        <h2 id="people" className={ws.cardTitle}>People</h2>
        <a href="/staff/users" className={ws.linkBtn}>Open all people</a>
      </div>
      <div className={c.askGrid}>
        <Kpi label="Active now" value={String(a.now15m)} note="last 15 minutes" tone={a.now15m ? 'good' : undefined} />
        <Kpi label="Active today" value={String(a.today)} note="since midnight, KL" />
        <Kpi label="Active this week" value={String(a.week)} />
        <Kpi label="Active this month" value={String(a.month)} />
      </div>
      <h3 className={c.subhead}>Daily active people</h3>
      <DailyActive daily={a.daily} />
      <div className={c.split}>
        <div>
          <h3 className={c.subhead}>Recently active</h3>
          <ul className={c.recent}>
            {a.recent.map((r) => (
              <li key={r.id}>
                <a href={`/staff/users?id=${r.id}`}><b>{r.name ?? r.email}</b><span>{ROLE[r.role] ?? r.role}</span></a>
                <time dateTime={r.at} title={klTime(r.at)}>{ago(r.at)} ago</time>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className={c.subhead}>Roles</h3>
          <ul className={c.bars}>
            {(['student', 'iss', 'utm_staff', 'admin'] as const).map((k) => {
              const top = Math.max(1, ...Object.values(a.roles))
              return <li key={k}><span className={c.barLabel}>{ROLE[k]}</span><span className={c.barTrack}><span className={c.barFill} style={{ width: `${Math.round((a.roles[k] / top) * 100)}%` }} /></span><span className={c.barN}>{a.roles[k]}</span></li>
            })}
          </ul>
        </div>
      </div>
    </section>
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
  const q = useQuery({ queryKey: ['insights'], enabled: me.isAdmin, queryFn: () => call<Insights & { activity: Activity | null }>('/api/v1/admin/insights'), refetchInterval: 60_000 })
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

      {d.activity && <People a={d.activity} />}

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
        <p className={ws.cardSub}>How answers were produced and what students ask about. Read the questions themselves, with names and dates removed, in <a href="/staff/ask" className={ws.linkBtn}>Ask NHR review</a>.</p>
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
