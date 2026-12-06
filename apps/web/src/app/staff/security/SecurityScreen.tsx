// Author: Nahid Hasan Rayan (NHR)
'use client'
// Security: what Payung is defending against right now. Live defences, alerts to act on, attacker
// profiles grouped by address (what they tried, from where, on what), accounts under attack,
// blocked addresses and the full event log. Refreshes every 30 seconds.
import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StaffShell } from '../StaffShell'
import { call, ago, klTime } from '../api'
import { enableAlertsHere } from '@/lib/push'
import ws from '@/styles/workspace.module.css'
import c from '@/styles/control.module.css'
import s from '@/styles/security.module.css'

type Sev = 'info' | 'low' | 'medium' | 'high' | 'critical'
interface Attacker {
  ip: string; events: number; fails: number; accounts: number; staffTargets: number; probes: number; injections: number; blockedHits: number
  countries: string[]; cities: string[]; devices: string[]; emails: string[]; paths: string[]; firstSeen: string; lastSeen: string; blocked: boolean; risk: number
}
interface Overview {
  kpis: { failed24h: number; accounts24h: number; high7d: number; open: number; honeypot7d: number; injection7d: number; stuffing7d: number; blocked: number; locked: number }
  locked: Array<{ email: string; fails: number; until: string }>
  daily: Array<{ day: string; failed: number; threats: number }>
  attackers: Attacker[]
  blocked: Array<{ ip: string; reason: string; auto: boolean; createdAt: string; expiresAt: string | null }>
  alerts: { level: string; pushReady: boolean }
  you: string
}
interface Event {
  id: string; at: string; kind: string; severity: Sev; userId: string | null; email: string | null; ip: string | null; country: string | null; city: string | null
  device: string | null; ua: string | null; path: string | null; detail: Record<string, unknown>; ackedAt: string | null
}

export const KIND: Record<string, string> = {
  sign_in: 'Signed in', login_failed: 'Wrong password', login_locked: 'Sign-in refused, account locked', login_after_failures: 'Signed in after failed attempts',
  credential_stuffing: 'Password guessing across accounts', mfa_failed: 'Wrong authenticator code', new_device: 'Staff sign-in, new device',
  blocked_hit: 'Blocked address came back', honeypot: 'Scanner probe', prompt_injection: 'Prompt injection on Ask NHR', rate_limited: 'Rate limit hit',
  role_change: 'Role changed', admin_action: 'Admin action', account_created: 'New account', request_created: 'New request',
  feedback_created: 'New feedback', ip_blocked: 'Address blocked', ip_unblocked: 'Address unblocked',
}

const where = (city: string | null, country: string | null) => [city, country].filter(Boolean).join(', ') || 'Unknown place'

function Sev({ v }: { v: Sev }) { return <span className={s.sev} data-sev={v}>{v}</span> }

function Kpi({ label, value, note, urgent }: { label: string; value: number; note?: string; urgent?: boolean }) {
  return (
    <div className={c.kpi} data-tone={urgent && value > 0 ? 'urgent' : value === 0 ? 'good' : undefined}>
      <span className={c.kpiLabel}>{label}</span>
      <span className={c.kpiValue}>{value}</span>
      {note && <span className={c.kpiNote}>{note}</span>}
    </div>
  )
}

function detailText(e: Event): string {
  const d = e.detail ?? {}
  if (e.kind === 'credential_stuffing') return `${String(d.accounts)} accounts, ${String(d.fails)} tries, blocked ${String(d.blockedHours)} h`
  if (e.kind === 'login_after_failures') return `${String(d.failedSince)} wrong passwords before this`
  if (e.kind === 'prompt_injection') return `${(d.signs as string[] | undefined)?.join(', ') ?? ''}${d.sample ? ` · “${String(d.sample)}”` : ''}`
  if (e.kind === 'login_failed' && d.staffAccount) return 'Staff or admin account'
  if (e.kind === 'role_change' || e.kind === 'admin_action') return [d.action, d.role, d.target].filter(Boolean).map(String).join(' · ')
  if (e.kind === 'ip_blocked') return String(d.reason ?? '')
  if (e.kind === 'request_created') return [d.type, d.ref].filter(Boolean).map(String).join(' · ')
  return ''
}

function Trend({ daily }: { daily: Overview['daily'] }) {
  const top = Math.max(1, ...daily.map((d) => d.failed + d.threats))
  return (
    <figure style={{ margin: 0 }}>
      <div className={s.bars} role="img" aria-label="Failed sign-ins and threats over the last 14 days">
        {daily.map((d) => (
          <div key={d.day} className={s.day} title={`${d.day}: ${d.failed} failed sign-ins, ${d.threats} threats`}>
            <span className={s.dayThreat} style={{ height: `${(d.threats / top) * 100}%` }} />
            <span className={s.dayFail} style={{ height: `${(d.failed / top) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className={s.dayLabels} aria-hidden>{daily.map((d) => <span key={d.day}>{d.day.slice(8)}</span>)}</div>
      <figcaption className={s.key}><span><i className={s.dayFail} />Failed sign-ins</span><span><i className={s.dayThreat} />Threats</span></figcaption>
    </figure>
  )
}

function useRefresh() {
  const qc = useQueryClient()
  return () => { void qc.invalidateQueries({ queryKey: ['security'] }); void qc.invalidateQueries({ queryKey: ['security-events'] }) }
}

function AttackerCard({ a, you, onTimeline }: { a: Attacker; you: string; onTimeline: (ip: string) => void }) {
  const refresh = useRefresh()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const level = a.risk >= 60 ? 'high' : a.risk >= 25 ? 'mid' : 'low'
  async function act(hours: number | null, unblock = false) {
    setBusy(true); setMsg(null)
    try {
      if (unblock) await call('/api/v1/admin/security/block', { method: 'DELETE', body: JSON.stringify({ ip: a.ip }) })
      else await call('/api/v1/admin/security/block', { method: 'POST', body: JSON.stringify({ ip: a.ip, reason: `Blocked from the Security page (risk ${a.risk})`, hours }) })
      refresh()
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Could not save.') } finally { setBusy(false) }
  }
  const tried = [
    a.fails ? `${a.fails} wrong password${a.fails === 1 ? '' : 's'}` : null,
    a.accounts > 1 ? `on ${a.accounts} accounts` : null,
    a.staffTargets ? `${a.staffTargets} on staff accounts` : null,
    a.probes ? `${a.probes} scanner probe${a.probes === 1 ? '' : 's'}` : null,
    a.injections ? `${a.injections} prompt injection${a.injections === 1 ? '' : 's'}` : null,
    a.blockedHits ? `came back ${a.blockedHits}× while blocked` : null,
  ].filter(Boolean).join(', ') || `${a.events} events`
  return (
    <li className={s.attacker} data-blocked={a.blocked || undefined}>
      <div className={s.attackerHead}>
        <b>{a.ip}</b>
        {a.ip === you && <span className={s.sev}>you</span>}
        {a.blocked && <span className={s.blockedTag}>Blocked</span>}
        <span className={s.risk}>Risk {a.risk}<span className={s.riskTrack}><span className={s.riskFill} data-level={level} style={{ width: `${a.risk}%` }} /></span></span>
      </div>
      <p className={ws.cardSub} style={{ margin: 0 }}>{tried}</p>
      <dl className={s.facts}>
        <div><dt>From</dt><dd>{[...a.cities, ...a.countries].join(', ') || 'Unknown'}</dd></div>
        <div><dt>Using</dt><dd>{a.devices.join(' · ') || 'Unknown'}</dd></div>
        <div><dt>First seen</dt><dd>{klTime(a.firstSeen)}</dd></div>
        <div><dt>Last seen</dt><dd>{ago(a.lastSeen)} ago</dd></div>
        {a.emails.length > 0 && <div style={{ gridColumn: '1 / -1' }}><dt>Accounts tried</dt><dd className={s.mono}>{a.emails.join(', ')}</dd></div>}
        {a.paths.length > 0 && <div style={{ gridColumn: '1 / -1' }}><dt>Paths probed</dt><dd className={s.mono}>{a.paths.join(', ')}</dd></div>}
      </dl>
      <div className={s.btnRow}>
        <button type="button" className={ws.btn} onClick={() => onTimeline(a.ip)}>Timeline</button>
        <a className={ws.btn} href={`https://ipinfo.io/${encodeURIComponent(a.ip)}`} target="_blank" rel="noreferrer noopener">Look up owner</a>
        {a.blocked ? <button type="button" className={ws.btn} disabled={busy} onClick={() => void act(null, true)}>Unblock</button>
          : a.ip !== you && <>
            <button type="button" className={ws.btnPrimary} disabled={busy} onClick={() => void act(24)}>Block 24 hours</button>
            <button type="button" className={ws.btn} disabled={busy} onClick={() => void act(null)}>Block permanently</button>
          </>}
      </div>
      {msg && <p className={ws.warn} role="alert">{msg}</p>}
    </li>
  )
}

function EventFeed({ items, onAck, ackable }: { items: Event[]; onAck?: (ids: string[]) => void; ackable?: boolean }) {
  if (!items.length) return <p className={ws.empty}>Nothing here.</p>
  return (
    <ul className={s.feed}>
      {items.map((e) => (
        <li key={e.id} className={s.item} data-sev={e.severity}>
          <div className={s.itemHead}><Sev v={e.severity} /><b>{KIND[e.kind] ?? e.kind}</b>{e.email && <span className={s.mono}>{e.email}</span>}</div>
          {ackable && onAck && !e.ackedAt && <button type="button" className={ws.linkBtn} onClick={() => onAck([e.id])}>Acknowledge</button>}
          <div className={s.meta}>
            <span>{klTime(e.at)} ({ago(e.at)} ago)</span>
            {e.ip && <span className={s.mono}>{e.ip}</span>}
            {(e.city || e.country) && <span>{where(e.city, e.country)}</span>}
            {e.device && <span>{e.device}</span>}
            {e.path && e.kind !== 'role_change' && e.kind !== 'admin_action' && <span className={s.mono}>{e.path}</span>}
            {detailText(e) && <span>{detailText(e)}</span>}
          </div>
        </li>
      ))}
    </ul>
  )
}

function Alerts() {
  const refresh = useRefresh()
  const q = useQuery({ queryKey: ['security-events', 'open'], queryFn: () => call<{ items: Event[] }>('/api/v1/admin/security/events?open=1').then((r) => r.items), refetchInterval: 30_000 })
  async function ack(ids: string[] | 'all') { await call('/api/v1/admin/security/ack', { method: 'POST', body: JSON.stringify({ ids }) }).catch(() => undefined); refresh() }
  const n = q.data?.length ?? 0
  return (
    <section className={ws.card} aria-labelledby="alerts">
      <div className={c.cardHead}>
        <h2 id="alerts" className={ws.cardTitle}>Alerts to review{n > 0 && <span className={s.badge}>{n}</span>}</h2>
        {n > 0 && <button type="button" className={ws.linkBtn} onClick={() => void ack('all')}>Acknowledge all</button>}
      </div>
      <p className={ws.cardSub}>Medium, high and critical events you have not looked at yet.</p>
      {q.isPending ? <p className={ws.cardSub}>Loading…</p> : <EventFeed items={q.data ?? []} ackable onAck={(ids) => void ack(ids)} />}
    </section>
  )
}

function Log({ ip, setIp }: { ip: string; setIp: (v: string) => void }) {
  const [kind, setKind] = useState('')
  const [severity, setSeverity] = useState('')
  const [email, setEmail] = useState('')
  const qs = new URLSearchParams(Object.entries({ kind, severity, ip: ip.trim(), email: email.trim() }).filter(([, v]) => v)).toString()
  const q = useQuery({ queryKey: ['security-events', qs], queryFn: () => call<{ items: Event[] }>(`/api/v1/admin/security/events${qs ? `?${qs}` : ''}`).then((r) => r.items), refetchInterval: 30_000 })
  return (
    <section className={ws.card} aria-labelledby="log" id="log-card">
      <div className={c.cardHead}><h2 id="log" className={ws.cardTitle}>Activity log</h2><span className={ws.cardSub}>Latest 200 · kept 60 days</span></div>
      <div className={s.filters}>
        <label>What<select value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Everything</option>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Severity<select value={severity} onChange={(e) => setSeverity(e.target.value)}><option value="">Any</option>{['critical', 'high', 'medium', 'low', 'info'].map((v) => <option key={v}>{v}</option>)}</select></label>
        <label>Address<input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="IP address" inputMode="text" /></label>
        <label>Account<input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email" type="email" /></label>
        {(kind || severity || ip || email) && <button type="button" className={ws.linkBtn} onClick={() => { setKind(''); setSeverity(''); setIp(''); setEmail('') }}>Clear</button>}
      </div>
      {q.isPending ? <p className={ws.cardSub}>Loading…</p> : <EventFeed items={q.data ?? []} />}
    </section>
  )
}

function BlockForm({ you }: { you: string }) {
  const refresh = useRefresh()
  const [ip, setIp] = useState('')
  const [reason, setReason] = useState('')
  const [hours, setHours] = useState('24')
  const [msg, setMsg] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault(); setMsg(null)
    try {
      await call('/api/v1/admin/security/block', { method: 'POST', body: JSON.stringify({ ip: ip.trim(), reason: reason.trim(), hours: hours === 'forever' ? null : Number(hours) }) })
      setIp(''); setReason(''); refresh()
    } catch (err) { setMsg(err instanceof Error ? err.message : 'Could not block.') }
  }
  return (
    <form className={s.filters} onSubmit={(e) => void submit(e)}>
      <label>Address<input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="203.0.113.7" required /></label>
      <label>Reason<input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why" required minLength={3} /></label>
      <label>For<select value={hours} onChange={(e) => setHours(e.target.value)}><option value="1">1 hour</option><option value="24">24 hours</option><option value="168">7 days</option><option value="forever">Until unblocked</option></select></label>
      <button className={ws.btnPrimary} disabled={ip.trim() === you}>Block address</button>
      {msg && <p className={ws.warn} role="alert">{msg}</p>}
    </form>
  )
}

function AlertSettings({ level, pushReady }: { level: string; pushReady: boolean }) {
  const refresh = useRefresh()
  const [msg, setMsg] = useState<string | null>(null)
  async function save(l: string) { await call('/api/v1/admin/security/alerts', { method: 'POST', body: JSON.stringify({ level: l }) }).catch(() => undefined); refresh() }
  async function enable() {
    setMsg(null)
    const st = await enableAlertsHere().catch(() => 'off' as const)
    setMsg(st === 'on' ? 'This device will get alerts.' : st === 'not-configured' ? 'Set the VAPID keys in Vercel first.' : st === 'blocked' ? 'Notifications are blocked for this site in your browser settings.' : st === 'install-first' ? 'On iPhone, add Payung to your Home Screen first.' : 'Notifications were not allowed.')
  }
  async function test() {
    setMsg(null)
    try { await call('/api/v1/admin/security/alerts', { method: 'POST', body: JSON.stringify({ test: true }) }); setMsg('Test alert sent. It should arrive in a few seconds.') } catch (e) { setMsg(e instanceof Error ? e.message : 'Could not send.') }
  }
  return (
    <section className={ws.card} aria-labelledby="alert-settings">
      <h2 id="alert-settings" className={ws.cardTitle}>Alerts on your phone</h2>
      <p className={ws.cardSub}>{pushReady ? 'Payung pushes security events to every device where you turn alerts on. Each kind of event from one address alerts at most once every 15 minutes.' : 'Push is not configured yet. Set the VAPID keys in Vercel to receive alerts. Everything is still recorded here.'}</p>
      <div className={s.filters}>
        <label>Alert me about<select value={level} onChange={(e) => void save(e.target.value)}>
          <option value="critical">Critical only</option><option value="high">High and critical</option><option value="medium">Medium and above</option><option value="all">Everything that happens</option>
        </select></label>
        <button type="button" className={ws.btn} onClick={() => void enable()} disabled={!pushReady}>Turn on alerts on this device</button>
        <button type="button" className={ws.btn} onClick={() => void test()} disabled={!pushReady}>Send a test alert</button>
      </div>
      {msg && <p className={ws.cardSub} role="status">{msg}</p>}
    </section>
  )
}

function Body() {
  const [ip, setIp] = useState('')
  const q = useQuery({ queryKey: ['security'], queryFn: () => call<Overview>('/api/v1/admin/security'), refetchInterval: 30_000 })
  const refresh = useRefresh()
  if (q.isPending) return <p className={ws.cardSub}>Loading security…</p>
  if (!q.data) return <p className={ws.warn}>Could not load security data.</p>
  const d = q.data
  const k = d.kpis
  function timeline(addr: string) { setIp(addr); document.getElementById('log-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  async function unblock(addr: string) { await call('/api/v1/admin/security/block', { method: 'DELETE', body: JSON.stringify({ ip: addr }) }).catch(() => undefined); refresh() }
  return (
    <div className={`${ws.page} ${s.root}`}>
      <header className={ws.head}>
        <div className={ws.headText}>
          <p className={ws.kicker}>Admin</p>
          <h1 className={ws.title}>Security</h1>
          <p className={ws.lead}>Every sign-in attempt, probe and sensitive change, who did it, from where and on what. Your address right now: <span className={s.mono}>{d.you}</span>.</p>
        </div>
      </header>

      <div className={c.kpis}>
        <Kpi label="Failed sign-ins" value={k.failed24h} note={`last 24 h · ${k.accounts24h} account${k.accounts24h === 1 ? '' : 's'}`} urgent={k.failed24h >= 10} />
        <Kpi label="Accounts locked now" value={k.locked} note="5 wrong passwords in 15 min" urgent />
        <Kpi label="Blocked addresses" value={k.blocked} />
        <Kpi label="Alerts to review" value={k.open} urgent />
        <Kpi label="High or critical" value={k.high7d} note="last 7 days" urgent />
        <Kpi label="Scanner probes" value={k.honeypot7d} note="last 7 days" />
        <Kpi label="Prompt injections" value={k.injection7d} note="Ask NHR, last 7 days" />
        <Kpi label="Password guessing" value={k.stuffing7d} note="many accounts, last 7 days" urgent />
      </div>

      <section className={ws.card} aria-labelledby="defences">
        <h2 id="defences" className={ws.cardTitle}>Defences running</h2>
        <ul className={s.defences}>
          <li><span className={s.on} /><span><b>Account lockout</b>5 wrong passwords on one account in 15 minutes locks it for 15 minutes. Each wrong password on a staff account is a high alert.</span></li>
          <li><span className={s.on} /><span><b>Password-guessing block</b>An address that tries 5 or more accounts in 15 minutes is blocked for 24 hours (critical alert).</span></li>
          <li><span className={s.on} /><span><b>Honeypot</b>Paths like /wp-admin, /.env and /phpmyadmin are traps. 3 probes in an hour block the address for 24 hours.</span></li>
          <li><span className={s.on} /><span><b>Blocked addresses refused</b>Every API answers 403 to a blocked address, and its return is logged.</span></li>
          <li><span className={s.on} /><span><b>Ask NHR red-team watch</b>Prompt-injection and jailbreak patterns are logged. Answers stay safe: rules decide, output is validated, personal data is redacted.</span></li>
          <li><span className={s.on} /><span><b>Staff sign-in checks</b>Authenticator required; wrong codes and sign-ins from a new device or country are alerted. Owners are warned of failed attempts at their next sign-in.</span></li>
          <li><span className={s.on} /><span><b>Rate limits and origin checks</b>Every API route is rate-limited and refuses cross-site writes. Repeated limit hits are logged.</span></li>
          <li><span className={d.alerts.pushReady ? s.on : s.off} /><span><b>Phone alerts</b>{d.alerts.pushReady ? 'Ready. Turn them on below for each device.' : 'Waiting for VAPID keys in Vercel.'}</span></li>
        </ul>
      </section>

      <Alerts />

      <section className={ws.card} aria-labelledby="trend">
        <h2 id="trend" className={ws.cardTitle}>Last 14 days</h2>
        <Trend daily={d.daily} />
      </section>

      <section className={ws.card} aria-labelledby="attackers">
        <h2 id="attackers" className={ws.cardTitle}>Who is attacking</h2>
        <p className={ws.cardSub}>One card per address over the last 30 days, highest risk first. Place comes from the network edge and is approximate; a VPN or shared Wi-Fi hides the real person. “Look up owner” shows the network that owns the address.</p>
        {d.attackers.length ? <ul className={s.attackers}>{d.attackers.map((a) => <AttackerCard key={a.ip} a={a} you={d.you} onTimeline={timeline} />)}</ul> : <p className={ws.empty}>No suspicious addresses in the last 30 days.</p>}
      </section>

      <section className={ws.card} aria-labelledby="locked">
        <h2 id="locked" className={ws.cardTitle}>Accounts under attack</h2>
        {d.locked.length ? (
          <div className={s.tableWrap}><table className={s.table}>
            <thead><tr><th>Account</th><th>Wrong passwords</th><th>Locked until</th></tr></thead>
            <tbody>{d.locked.map((l) => <tr key={l.email}><td className={s.mono}>{l.email}</td><td>{l.fails}</td><td>{klTime(l.until)}</td></tr>)}</tbody>
          </table></div>
        ) : <p className={ws.empty}>No account is locked right now.</p>}
      </section>

      <section className={ws.card} aria-labelledby="blocked">
        <h2 id="blocked" className={ws.cardTitle}>Blocked addresses</h2>
        <BlockForm you={d.you} />
        {d.blocked.length ? (
          <div className={s.tableWrap}><table className={s.table}>
            <thead><tr><th>Address</th><th>Why</th><th>By</th><th>Until</th><th /></tr></thead>
            <tbody>{d.blocked.map((b) => (
              <tr key={b.ip}><td className={s.mono}>{b.ip}</td><td>{b.reason}</td><td>{b.auto ? 'Automatic' : 'Admin'}</td><td>{b.expiresAt ? klTime(b.expiresAt) : 'Until unblocked'}</td>
                <td><button type="button" className={ws.linkBtn} onClick={() => void unblock(b.ip)}>Unblock</button></td></tr>
            ))}</tbody>
          </table></div>
        ) : <p className={ws.empty}>No address is blocked.</p>}
      </section>

      <Log ip={ip} setIp={setIp} />
      <AlertSettings level={d.alerts.level} pushReady={d.alerts.pushReady} />
    </div>
  )
}

export function SecurityScreen() {
  return <StaffShell>{(st) => st.isAdmin ? <Body /> : <section className={ws.card}><h1 className={ws.cardTitle}>Admins only</h1><p className={ws.cardSub}>Security is visible to admins.</p></section>}</StaffShell>
}
