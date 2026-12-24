// Author: Nahid Hasan Rayan (NHR)
'use client'
// Settings: who you are, how Payung reaches you, how it looks, and what it keeps.
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Bell, BellOff, BrainCircuit, Cat, Download, Globe, KeyRound, LogOut, MessageSquareHeart, Pencil, Send, ShieldCheck, Smartphone, Trash2, UserRound } from 'lucide-react'
import { Link, useRouter } from '@/i18n/navigation'
import { useConfig } from '@/lib/useConfig'
import { clearStore } from '@/lib/repoBridge'
import { setDemoClock, useToday } from '@/lib/useToday'
import { Sheet } from '@/components/Sheet'
import { useToast } from '@/components/Toast'
import { useStore } from '@/lib/useStore'
import { setCatOn, setProfile, STUDY_STAGES, type Profile } from '@/lib/repo'
import { buildSchedule, currentPushState, disablePush, enablePush, testPush, type PushState } from '@/lib/push'
import { SiteCredit } from '@/components/site/SiteCredit'
import s from '@/styles/settings.module.css'
import fb from '@/styles/feedback.module.css'
import { FACULTIES, FACULTY_PROGRAMMES, facultyOf, pushFaculty } from '@/lib/faculty'

const LOCALE_NAMES: Record<string, string> = { en: 'English', ms: 'Bahasa Melayu', 'zh-Hans': '中文', ar: 'العربية' }

export function SettingsScreen({ locale }: { locale: string }) {
  const t = useTranslations('settings')
  const { data: config } = useConfig()
  const demoMode = config?.releaseSha === 'dev' || process.env.NODE_ENV !== 'production'

  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1 className={s.title}>{t('title')}</h1>
        <p className={s.lead}>{t('lead')}</p>
      </header>

      <ProfileCard />
      <NotificationsCard />
      <AskNhrCard />

      <section className={s.card} aria-labelledby="look-h">
        <h2 id="look-h" className={s.cardTitle}><Globe size={18} aria-hidden="true" />{t('appearance')}</h2>
        <div className={s.field}>
          <span className={s.label}>{t('language')}</span>
          <div className={s.segment} role="group" aria-label={t('language')}>
            {Object.entries(LOCALE_NAMES).map(([code, name]) => (
              <a key={code} href={`/${code}/me/settings`} className={s.segmentItem} aria-current={code === locale ? 'true' : undefined} lang={code}>{name}</a>
            ))}
          </div>
        </div>
        <CatRow />
      </section>

      <DataCard />
      <AccountCard />
      {demoMode && <DemoClock />}

      <section className={s.about} aria-label={t('about')}>
        <dl>
          <div><dt>{t('rulesVersion')}</dt><dd>{config?.ruleSetVersion ?? '—'}</dd></div>
          <div><dt>{t('contractVersion')}</dt><dd>{config?.contractVersion ?? '—'}</dd></div>
          <div><dt>{t('releaseSha')}</dt><dd>{(config?.releaseSha ?? 'dev').slice(0, 7)}</dd></div>
        </dl>
        <SiteCredit compact />
      </section>
    </div>
  )
}

function ProfileCard() {
  const t = useTranslations('settings')
  const tp = useTranslations('onboard.programmes')
  const ts = useTranslations('onboard.about.stages')
  const { profile } = useStore()
  const [edit, setEdit] = useState<Profile | null>(null)
  const [saved, setSaved] = useState(false)
  if (!profile) {
    return (
      <section className={s.card}>
        <h2 className={s.cardTitle}><UserRound size={18} aria-hidden="true" />{t('profile')}</h2>
        <p className={s.muted}>{t('noProfile')}</p>
        <Link href="/welcome/about" className={s.btnPrimary}>{t('setUp')}</Link>
      </section>
    )
  }
  const initials = profile.displayName.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  const valid = edit ? edit.displayName.trim().length > 0 && /^[A-Z0-9]{6,12}$/.test(edit.matricNo) : false
  return (
    <section className={s.card} aria-labelledby="profile-h">
      <div className={s.profileTop}>
        <span className={s.avatar} aria-hidden="true">{initials}</span>
        <div className={s.profileText}>
          <h2 id="profile-h" className={s.profileName}>{profile.displayName}</h2>
          <p className={s.muted}><span dir="ltr">{profile.matricNo}</span> · {facultyOf(profile.programme)} · {profile.programme} · {ts(profile.stage)}</p>
          {profile.email && <p className={s.muted} dir="ltr">{profile.email}</p>}
        </div>
        {!edit && <button type="button" className={s.iconBtn} onClick={() => { setEdit(profile); setSaved(false) }} aria-label={t('edit')}><Pencil size={16} aria-hidden="true" /></button>}
      </div>
      {saved && !edit && <p className={s.ok} role="status">{t('saved')}</p>}
      {edit && (
        <form className={s.form} onSubmit={(e) => { e.preventDefault(); if (!valid) return; setProfile({ ...edit, displayName: edit.displayName.trim() }); void pushFaculty(edit.programme); setEdit(null); setSaved(true) }}>
          <label className={s.field}><span className={s.label}>{t('name')}</span>
            <input className={s.input} value={edit.displayName} maxLength={60} onChange={(e) => setEdit({ ...edit, displayName: e.target.value })} />
          </label>
          <label className={s.field}><span className={s.label}>{t('matric')}</span>
            <input className={s.input} value={edit.matricNo} maxLength={12} dir="ltr" onChange={(e) => setEdit({ ...edit, matricNo: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} />
          </label>
          <div className={s.two}>
            <label className={s.field}><span className={s.label}>{t('programme')}</span>
              <select className={s.input} value={edit.programme} onChange={(e) => setEdit({ ...edit, programme: e.target.value as Profile['programme'] })}>
                {FACULTIES.map((f) => (
                  <optgroup key={f} label={f}>
                    {FACULTY_PROGRAMMES[f].map((c) => <option key={c} value={c}>{c} · {tp(c)}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className={s.field}><span className={s.label}>{t('stage')}</span>
              <select className={s.input} value={edit.stage} onChange={(e) => setEdit({ ...edit, stage: e.target.value as Profile['stage'] })}>
                {STUDY_STAGES.map((c) => <option key={c} value={c}>{ts(c)}</option>)}
              </select>
            </label>
          </div>
          <div className={s.actions}>
            <button type="submit" className={s.btnPrimary} disabled={!valid}>{t('save')}</button>
            <button type="button" className={s.btn} onClick={() => setEdit(null)}>{t('cancel')}</button>
          </div>
        </form>
      )}
    </section>
  )
}

function NotificationsCard() {
  const t = useTranslations('settings.push')
  const store = useStore()
  const today = useToday()
  const toast = useToast()
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { currentPushState().then(setState).catch(() => setState('unsupported')) }, [])
  const upcoming = buildSchedule(store, today).slice(0, 3)
  const fmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' })

  async function toggle() {
    setBusy(true); setError(null)
    try { setState(state === 'on' ? await disablePush() : await enablePush(store, today)) } catch (e) { setError(e instanceof Error ? e.message : t('failed')) }
    setBusy(false)
  }
  async function test() {
    setBusy(true)
    const ok = await testPush().catch(() => false)
    toast.show({ message: ok ? t('testSent') : t('failed') })
    setBusy(false)
  }

  const on = state === 'on'
  const canToggle = state === 'on' || state === 'off'
  return (
    <section className={s.card} aria-labelledby="push-h">
      <h2 id="push-h" className={s.cardTitle}>{on ? <Bell size={18} aria-hidden="true" /> : <BellOff size={18} aria-hidden="true" />}{t('title')}</h2>
      <div className={s.row}>
        <span className={s.rowText}>
          <span id="push-label" className={s.rowTitle}>{t('label')}</span>
          <span className={s.rowMeta}>{t('body')}</span>
        </span>
        <button type="button" role="switch" aria-checked={on} aria-labelledby="push-label" className={s.switch} disabled={!canToggle || busy} aria-busy={busy} onClick={() => void toggle()}>
          <span className={s.knob} aria-hidden="true" />
        </button>
      </div>
      {state && state !== 'on' && state !== 'off' && (
        <p className={state === 'blocked' ? s.warn : s.note}><Smartphone size={16} aria-hidden="true" />{t(`state.${state}`)}</p>
      )}
      {error && <p className={s.warn} role="alert">{error}</p>}
      {on && (
        <>
          {upcoming.length > 0 ? (
            <ul className={s.upcoming} aria-label={t('next')}>
              {upcoming.map((i) => <li key={i.key}><span>{i.title}</span><time dateTime={i.at}>{fmt.format(new Date(i.at))}</time></li>)}
            </ul>
          ) : <p className={s.muted}>{t('none')}</p>}
          <button type="button" className={s.btn} onClick={() => void test()} disabled={busy}><Send size={16} aria-hidden="true" />{t('test')}</button>
        </>
      )}
    </section>
  )
}

function AskNhrCard() {
  const t = useTranslations('settings.nhr')
  const toast = useToast()
  const [prefs, setPrefs] = useState<{ remember: boolean; improve: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    fetch('/api/v1/assistant/memory').then((r) => (r.ok ? r.json() : null)).then((p: { remember: boolean; improve: boolean } | null) => { if (p) setPrefs({ remember: p.remember, improve: p.improve }) }).catch(() => undefined)
  }, [])
  if (!prefs) return null

  async function save(next: Partial<{ remember: boolean; improve: boolean }>) {
    setBusy(true)
    const r = await fetch('/api/v1/assistant/memory', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(next) }).catch(() => null)
    if (r?.ok) setPrefs((await r.json()) as { remember: boolean; improve: boolean })
    else toast.show({ message: t('failed') })
    setBusy(false)
  }
  async function forget() {
    setBusy(true)
    const r = await fetch('/api/v1/assistant/memory', { method: 'DELETE' }).catch(() => null)
    toast.show({ message: r?.ok ? t('forgotten') : t('failed') })
    setBusy(false)
  }
  const row = (key: 'remember' | 'improve', title: string, body: string) => (
    <div className={s.row}>
      <span className={s.rowText}>
        <span id={`nhr-${key}`} className={s.rowTitle}>{title}</span>
        <span className={s.rowMeta}>{body}</span>
      </span>
      <button type="button" role="switch" aria-checked={prefs[key]} aria-labelledby={`nhr-${key}`} className={s.switch} disabled={busy} onClick={() => void save({ [key]: !prefs[key] })}>
        <span className={s.knob} aria-hidden="true" />
      </button>
    </div>
  )
  return (
    <section className={s.card} aria-labelledby="nhr-h">
      <h2 id="nhr-h" className={s.cardTitle}><BrainCircuit size={18} aria-hidden="true" />{t('title')}</h2>
      {row('remember', t('remember'), t('rememberBody'))}
      {row('improve', t('improve'), t('improveBody'))}
      {prefs.remember && <button type="button" className={s.btn} disabled={busy} onClick={() => void forget()}><Trash2 size={16} aria-hidden="true" />{t('forget')}</button>}
    </section>
  )
}

function CatRow() {
  const t = useTranslations('settings')
  const { catOn } = useStore()
  return (
    <div className={s.row}>
      <span className={s.rowIcon} aria-hidden="true"><Cat size={18} /></span>
      <span className={s.rowText}>
        <span id="cat-label" className={s.rowTitle}>{t('cat')}</span>
        <span className={s.rowMeta}>{t('catBody')}</span>
      </span>
      <button type="button" role="switch" aria-checked={catOn} aria-labelledby="cat-label" className={s.switch} onClick={() => setCatOn(!catOn)}>
        <span className={s.knob} aria-hidden="true" />
      </button>
    </div>
  )
}

function DataCard() {
  const t = useTranslations('settings')
  const tc = useTranslations('common')
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  return (
    <section className={s.card} aria-labelledby="data-h">
      <h2 id="data-h" className={s.cardTitle}><ShieldCheck size={18} aria-hidden="true" />{t('yourData')}</h2>
      <p className={s.muted}>{t('dataLead')}</p>
      <div className={s.actions}>
        <a href="/api/v1/me/export" className={s.btn} download><Download size={16} aria-hidden="true" />{t('download')}</a>
        <button type="button" className={s.btnDanger} onClick={() => setOpen(true)}><Trash2 size={16} aria-hidden="true" />{t('clearData')}</button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('clearData')} variant="center">
        <div className={s.form}>
          <p className={s.muted}>{t('clearWarning')}</p>
          <label className={s.field}><span className={s.label}>{t('clearTyped')}</span>
            <input className={s.input} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </label>
          <div className={s.actions}>
            <button type="button" className={s.btnDanger} disabled={typed !== 'DELETE'} onClick={() => { clearStore(); setOpen(false); setTyped(''); toast.show({ message: tc('done') }) }}>{t('clearData')}</button>
            <button type="button" className={s.btn} onClick={() => setOpen(false)}>{tc('cancel')}</button>
          </div>
        </div>
      </Sheet>
    </section>
  )
}

function AccountCard() {
  const t = useTranslations('settings')
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const signOut = async () => {
    setBusy(true)
    try { sessionStorage.removeItem('payung-staff-role') } catch { /* private mode */ }
    try { await fetch('/api/v1/me/sign-out', { method: 'POST' }) } catch { /* offline: still leave */ }
    router.replace('/')
    router.refresh()
  }
  return (
    <section className={s.card} aria-labelledby="acct-h">
      <h2 id="acct-h" className={s.cardTitle}><KeyRound size={18} aria-hidden="true" />{t('account')}</h2>
      <nav className={s.links} aria-labelledby="acct-h">
        <Link href="/me/password" className={s.linkRow}><KeyRound size={16} aria-hidden="true" />{t('changePassword')}</Link>
        <Link href="/feedback" className={`${s.linkRow} ${fb.glow}`}><MessageSquareHeart size={16} aria-hidden="true" />{t('feedback')}<span className={fb.glowBadge}>{t('feedbackBadge')}</span></Link>
      </nav>
      <button type="button" className={s.btnSignOut} onClick={() => void signOut()} disabled={busy} aria-busy={busy}><LogOut size={16} aria-hidden="true" />{t('signOut')}</button>
    </section>
  )
}

function DemoClock() {
  const t = useTranslations('settings')
  const tc = useTranslations('common')
  const toast = useToast()
  const [day, setDay] = useState('')
  return (
    <section className={s.card}>
      <h2 className={s.cardTitle}>{t('demoClock')}</h2>
      <p className={s.muted}>{t('demoClockBody')}</p>
      <div className={s.actions}>
        <input type="date" className={s.input} value={day} onChange={(e) => setDay(e.target.value)} aria-label={t('demoClock')} />
        <button type="button" className={s.btn} onClick={() => { setDemoClock(day || null); toast.show({ message: day || tc('undo') }) }}>{t('demoClock')}</button>
      </div>
    </section>
  )
}
