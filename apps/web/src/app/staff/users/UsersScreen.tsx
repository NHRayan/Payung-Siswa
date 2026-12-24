// Author: Nahid Hasan Rayan (NHR)
'use client'
// People: everyone with a Payung account. Filter by activity or role, see when each person was last
// active and how often, open one to see their requests, activity and audit trail, and act: change
// role, reset password or authenticator, suspend. Every action asks for a reason and is audited.
import { useEffect, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StaffShell } from '../StaffShell'
import { call, ago, klTime, StaffError, type Status } from '../api'
import type { Person } from '@/lib/server/people'
import ws from '@/styles/workspace.module.css'
import c from '@/styles/control.module.css'
import p from '@/styles/people.module.css'

type Filter = 'all' | 'today' | 'week' | 'month' | 'dormant' | 'never' | 'staff' | 'suspended' | 'mjiit' | 'fai'
type Role = Person['role']
const FILTERS: Array<[Filter, string]> = [['all', 'Everyone'], ['today', 'Active today'], ['week', 'This week'], ['month', 'This month'], ['dormant', 'Inactive 30+ days'], ['never', 'Never active'], ['staff', 'Staff and admins'], ['suspended', 'Suspended'], ['mjiit', 'MJIIT'], ['fai', 'FAI']]
const ROLE: Record<Role, string> = { admin: 'Admin', iss: 'Society representative', utm_staff: 'UTM International staff', student: 'Student' }
const ROLE_SHORT: Record<Role, string> = { admin: 'Admin', iss: 'Society rep', utm_staff: 'UTM staff', student: 'Student' }

interface Detail {
  person: Person
  days: Array<{ day: string; hits: number }>
  requests: Array<{ ref: string; type: string; subject: string; status: string; createdAt: string }>
  audit: Array<{ action: string; at: string; actor: string | null; meta: Record<string, unknown> }>
  roles: Array<{ role: string; officeId: string | null; status: string; grantedAt: string; reason: string | null }>
}
interface Office { id: string; name: string }
type Msg = { text: string; secret?: string; mfa?: boolean; bad?: boolean } | null

function lastActive(at: string | null) {
  if (!at) return 'Never'
  return `${ago(at)} ago`
}

/** 30 small squares, one per day, filled on days the person used Payung. */
function ActivityStrip({ days }: { days: Detail['days'] }) {
  const set = new Map(days.map((d) => [d.day, d.hits]))
  const out: Array<{ day: string; hits: number }> = []
  const today = new Date()
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86_400_000)
    const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(d)
    out.push({ day: key, hits: set.get(key) ?? 0 })
  }
  const active = out.filter((d) => d.hits > 0).length
  return (
    <div>
      <div className={p.strip} role="img" aria-label={`Active on ${active} of the last 30 days`}>
        {out.map((d) => <span key={d.day} data-on={d.hits > 0 ? (d.hits > 10 ? '2' : '1') : undefined} title={`${d.day}: ${d.hits ? `${d.hits} visits` : 'not active'}`} />)}
      </div>
      <p className={p.small}>Active on {active} of the last 30 days</p>
    </div>
  )
}

function RoleForm({ person, me, offices, onDone }: { person: Person; me: Status; offices: Office[]; onDone: (m: Msg) => void }) {
  const [role, setRole] = useState<Role>(person.role)
  const [office, setOffice] = useState(person.officeId ?? '')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const self = person.id === me.userId
  const changed = role !== person.role || (role === 'utm_staff' && office !== (person.officeId ?? ''))

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!changed || reason.trim().length < 3) return
    setBusy(true)
    try {
      // Remove the old workspace role first, then grant the new one. Students have no role row.
      if (person.role !== 'student' && person.role !== role) {
        await call('/api/v1/admin/team/revoke', { method: 'POST', body: JSON.stringify({ userId: person.id, role: person.role, reason: reason.trim() }) })
      }
      if (role !== 'student') {
        await call('/api/v1/admin/team', { method: 'POST', body: JSON.stringify({ email: person.email, role, officeId: role === 'utm_staff' ? office || null : null, displayName: person.name ?? undefined, reason: reason.trim() }) })
      }
      onDone({ text: role === 'student' ? `${person.name ?? person.email} is now a student account only.` : `${person.name ?? person.email} is now ${ROLE[role]}. They set up an authenticator at their next sign-in.` })
    } catch (x) {
      onDone({ text: x instanceof StaffError ? x.message : 'Could not change the role.', bad: true })
    } finally { setBusy(false) }
  }

  return (
    <form className={p.roleForm} onSubmit={save}>
      <fieldset className={p.roles} disabled={self}>
        <legend>Role</legend>
        {(['student', 'iss', 'utm_staff', 'admin'] as Role[]).map((r) => (
          <label key={r} className={p.roleOpt} data-on={role === r || undefined}>
            <input type="radio" name={`role-${person.id}`} value={r} checked={role === r} onChange={() => setRole(r)} />
            {ROLE[r]}
          </label>
        ))}
      </fieldset>
      {self && <p className={p.small}>You cannot change your own role.</p>}
      {role === 'utm_staff' && !self && (
        <label className={p.field}>Office
          <select value={office} onChange={(e) => setOffice(e.target.value)}>
            <option value="">Choose an office</option>
            {offices.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
      )}
      {changed && !self && (
        <>
          <label className={p.field}>Reason (kept in the audit log)
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="For example: elected ISS representative for 2027" />
          </label>
          <button className={ws.btnPrimary} disabled={busy || reason.trim().length < 3 || (role === 'utm_staff' && !office)}>Save role</button>
        </>
      )}
    </form>
  )
}

function PersonPanel({ id, me, offices, onMsg }: { id: string; me: Status; offices: Office[]; onMsg: (m: Msg) => void }) {
  const qc = useQueryClient()
  const d = useQuery({ queryKey: ['person', id], queryFn: () => call<Detail>(`/api/v1/admin/people/${id}`) })
  const [busy, setBusy] = useState(false)
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['person', id] }); void qc.invalidateQueries({ queryKey: ['people'] }) }

  async function act(fn: () => Promise<Msg>) {
    setBusy(true)
    try { onMsg(await fn()); refresh() }
    catch (e) { onMsg(e instanceof StaffError ? { text: e.message, mfa: e.code === 'MFA_REQUIRED', bad: true } : { text: 'Something went wrong. Try again.', bad: true }) }
    finally { setBusy(false) }
  }

  if (d.isPending) return <div className={p.panel}><p className={ws.cardSub}>Loading…</p></div>
  if (!d.data) return <div className={p.panel}><p className={ws.warn}>Could not load this person.</p></div>
  const { person: u, days, requests, audit, roles } = d.data
  const self = u.id === me.userId

  return (
    <div className={p.panel}>
      <dl className={p.facts}>
        <div><dt>Email</dt><dd dir="ltr">{u.email}</dd></div>
        <div><dt>Matric</dt><dd dir="ltr">{u.matric ?? '—'}</dd></div>
        <div><dt>Faculty</dt><dd>{u.faculty ?? 'Not set yet'}</dd></div>
        <div><dt>Joined</dt><dd>{klTime(u.joinedAt)}</dd></div>
        <div><dt>Last active</dt><dd>{u.lastActiveAt ? klTime(u.lastActiveAt) : 'Never'}</dd></div>
        <div><dt>Last sign-in</dt><dd>{u.lastSignInAt ? klTime(u.lastSignInAt) : 'Never'}</dd></div>
        <div><dt>Documents saved</dt><dd>{u.documents}</dd></div>
        <div><dt>Requests</dt><dd>{u.requests}{u.openRequests ? ` (${u.openRequests} open)` : ''}</dd></div>
        <div><dt>Authenticator</dt><dd>{u.authenticator ? 'Set up' : u.role === 'student' ? 'Not needed' : 'Not set up yet'}</dd></div>
      </dl>

      <ActivityStrip days={days} />

      <section className={p.block}>
        <h3>Role</h3>
        <RoleForm person={u} me={me} offices={offices} onDone={(m) => { onMsg(m); refresh() }} />
      </section>

      {!self && (
        <section className={p.block}>
          <h3>Account</h3>
          <div className={c.actions}>
            <button type="button" className={ws.linkBtn} disabled={busy} onClick={() => {
              const reason = window.prompt(`How did you confirm this is really ${u.email}? (kept in the audit log)`)
              if (reason && reason.trim().length >= 3) void act(async () => {
                const r = await call<{ temporaryPassword: string }>('/api/v1/admin/team/password', { method: 'POST', body: JSON.stringify({ email: u.email, reason: reason.trim() }) })
                return { text: `Temporary password for ${u.email}. It is shown only now: send it privately and ask them to change it in Settings.`, secret: r.temporaryPassword }
              })
            }}>Reset password</button>
            {u.role !== 'student' && (
              <button type="button" className={ws.linkBtn} disabled={busy} onClick={() => {
                if (window.confirm(`Remove the authenticator for ${u.email}? They set up a new one at their next sign-in.`)) void act(async () => {
                  const r = await call<{ removed: number }>(`/api/v1/admin/users/${u.id}/mfa-reset`, { method: 'POST' })
                  return { text: r.removed ? 'Authenticator removed. They set up a new one at their next sign-in.' : 'This account had no authenticator.' }
                })
              }}>Reset authenticator</button>
            )}
            <button type="button" className={ws.linkBtn} disabled={busy} onClick={() => {
              if (window.confirm(`${u.disabled ? 'Restore' : 'Suspend'} ${u.email}?`)) void act(async () => {
                await call(`/api/v1/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ disabled: !u.disabled }) })
                return { text: u.disabled ? 'Account restored.' : 'Account suspended. They can no longer use Payung.' }
              })
            }}>{u.disabled ? 'Restore account' : 'Suspend account'}</button>
          </div>
        </section>
      )}

      {requests.length > 0 && (
        <section className={p.block}>
          <h3>Requests</h3>
          <ul className={p.list}>
            {requests.map((r) => <li key={r.ref}><span className={p.mono}>{r.ref}</span><span>{r.subject}</span><span className={c.badge} data-state={['resolved', 'closed'].includes(r.status) ? 'ok' : 'warn'}>{r.status.replace('_', ' ')}</span></li>)}
          </ul>
        </section>
      )}

      {roles.length > 0 && (
        <section className={p.block}>
          <h3>Role history</h3>
          <ul className={p.list}>
            {roles.map((r) => <li key={r.role + r.grantedAt}><span>{ROLE_SHORT[r.role as Role] ?? r.role}{r.officeId ? ` · ${r.officeId}` : ''}</span><span>{r.status} · {klTime(r.grantedAt)}</span><span className={p.small}>{r.reason}</span></li>)}
          </ul>
        </section>
      )}

      <section className={p.block}>
        <h3>Audit trail</h3>
        {audit.length === 0 ? <p className={p.small}>No admin actions on this account yet.</p> : (
          <ul className={p.list}>
            {audit.map((a, i) => <li key={i}><span className={p.mono}>{a.action}</span><span>{a.actor ?? 'system'}</span><span className={p.small}>{klTime(a.at)}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  )
}

function People({ me }: { me: Status }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<'active' | 'joined' | 'name'>('active')
  const [term, setTerm] = useState('')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [msg, setMsg] = useState<Msg>(null)

  useEffect(() => { const id = new URLSearchParams(window.location.search).get('id'); if (id) setOpen(id) }, [])

  const list = useQuery({ queryKey: ['people', filter, sort, query], enabled: me.isAdmin,
    queryFn: () => call<{ items: Person[]; counts: Record<string, number> }>(`/api/v1/admin/people?filter=${filter}&sort=${sort}${query ? `&q=${encodeURIComponent(query)}` : ''}`) })
  const team = useQuery({ queryKey: ['admin-team'], enabled: me.isAdmin, queryFn: () => call<{ offices: Office[] }>('/api/v1/admin/team') })

  if (!me.isAdmin) return <section className={ws.card}><p className={ws.cardSub}>Only admins can manage people.</p></section>
  const counts = list.data?.counts ?? {}

  return (
    <>
      <header className={ws.headText}>
        <h1 className={ws.title}>People</h1>
        <p className={ws.lead}>Everyone with a Payung account, newest activity first. Open a person to change their role, reset their password or authenticator, or suspend them. Every action is written to the audit log.</p>
      </header>

      <div className={p.filters} role="tablist" aria-label="Show">
        {FILTERS.map(([f, label]) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} className={c.tab} onClick={() => setFilter(f)}>
            {label}{counts[f] !== undefined && <span className={p.count}>{counts[f]}</span>}
          </button>
        ))}
      </div>

      <form className={p.toolbar} role="search" onSubmit={(e) => { e.preventDefault(); setQuery(term.trim()) }}>
        <label className="sr-only" htmlFor="people-q">Search by name, email or matric</label>
        <input id="people-q" className={p.search} type="search" placeholder="Search by name, email or matric" value={term} onChange={(e) => setTerm(e.target.value)} />
        <label className={p.sort}>Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="active">Last active</option><option value="joined">Newest</option><option value="name">Name</option>
          </select>
        </label>
        <button className={ws.btnPrimary}>Search</button>
      </form>

      {msg && (
        <div className={msg.secret ? c.secret : msg.bad ? ws.warn : ws.cardSub} role="status">
          <p>{msg.text}</p>
          {msg.secret && <p><code dir="ltr">{msg.secret}</code> <button type="button" className={ws.linkBtn} onClick={() => void navigator.clipboard?.writeText(msg.secret!)}>Copy</button></p>}
          {msg.mfa && <p><a className={ws.linkBtn} href="/en/sign-in?reauth=1">Confirm with your authenticator</a>, then try again.</p>}
        </div>
      )}

      {list.isPending ? <p className={ws.cardSub}>Loading…</p> : list.error || !list.data ? <p className={ws.warn}>People could not load.</p> : list.data.items.length === 0 ? (
        <p className={ws.cardSub}>No one matches.</p>
      ) : (
        <ul className={p.rows}>
          {list.data.items.map((u) => (
            <li key={u.id} className={p.row} data-open={open === u.id || undefined}>
              <button type="button" className={p.rowBtn} aria-expanded={open === u.id} onClick={() => setOpen(open === u.id ? null : u.id)}>
                <span className={p.avatar} aria-hidden="true">{(u.name ?? u.email).slice(0, 1).toUpperCase()}</span>
                <span className={p.who}>
                  <b>{u.name ?? u.email}</b>
                  <small dir="ltr">{u.name ? u.email : ''}{u.matric ? `${u.name ? ' · ' : ''}${u.matric}` : ''}{u.faculty ? ` · ${u.faculty}` : ''}</small>
                </span>
                <span className={p.role} data-role={u.role}>{ROLE_SHORT[u.role]}</span>
                <span className={p.stat}><b title={u.lastActiveAt ? klTime(u.lastActiveAt) : undefined}>{lastActive(u.lastActiveAt)}</b><small>last active</small></span>
                <span className={p.stat}><b>{u.activeDays30}</b><small>days / 30</small></span>
                <span className={p.stat}><b>{u.documents}</b><small>documents</small></span>
                <span className={p.stat}><b>{u.requests}</b><small>requests</small></span>
                <span className={p.flags}>
                  {u.disabled && <span className={c.badge} data-state="off">Suspended</span>}
                  {u.role !== 'student' && !u.authenticator && <span className={c.badge} data-state="warn">No authenticator</span>}
                </span>
              </button>
              {open === u.id && <PersonPanel id={u.id} me={me} offices={team.data?.offices ?? []} onMsg={setMsg} />}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export function UsersScreen() {
  return <StaffShell>{(me) => <People me={me} />}</StaffShell>
}
