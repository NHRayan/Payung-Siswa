// Author: Nahid Hasan Rayan (NHR)
'use client'
// Settings (inside Me): language, demo clock (demo mode), clear local data (typed confirm), about.
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { useConfig } from '@/lib/useConfig'
import { clearStore } from '@/lib/repoBridge'
import { setDemoClock } from '@/lib/useToday'
import { Sheet } from '@/components/Sheet'
import { useToast } from '@/components/Toast'
import { useStore } from '@/lib/useStore'
import { setCatOn, setProfile, PROGRAMME_CODES, STUDY_STAGES, type Profile } from '@/lib/repo'
import { useRouter } from '@/i18n/navigation'
import { SiteCredit } from '@/components/site/SiteCredit'
import ws from '@/styles/workspace.module.css'

const LOCALE_NAMES: Record<string, string> = { en: 'English', ms: 'Bahasa Melayu', 'zh-Hans': '中文', ar: 'العربية' }

export function SettingsScreen({ locale }: { locale: string }) {
  const t = useTranslations('settings')
  const tc = useTranslations('common')
  const toast = useToast()
  const { data: config } = useConfig()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [demoDate, setDemoDate] = useState('')

  const demoMode = config?.releaseSha === 'dev' || process.env.NODE_ENV !== 'production'

  return (
    <div className="content">
      <h1 className="t-h1" style={{ marginBottom: 16 }}>{t('title')}</h1>

      <p className="field-label">{t('language')}</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
        {Object.entries(LOCALE_NAMES).map(([code, name]) => (
          <a
            key={code}
            href={`/${code}/me/settings`}
            className="btn btn-ghost"
            style={code === locale ? { background: 'var(--brand-tint)', borderColor: 'var(--brand)', color: 'var(--brand)' } : undefined}
          >
            {name}
          </a>
        ))}
      </div>

      <ProfileSettings />
      <CatSetting />
      <AccountActions />

      {demoMode && (
        <>
          <p className="field-label">{t('demoClock')}</p>
          <p className="t-small txt-secondary" style={{ marginBottom: 8 }}>{t('demoClockBody')}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="date"
              className="field"
              value={demoDate}
              onChange={(e) => setDemoDate(e.target.value)}
              aria-label={t('demoClock')}
            />
            <button
              className="btn btn-secondary"
              onClick={() => {
                setDemoClock(demoDate || null)
                toast.show({ message: demoDate ? demoDate : tc('undo') })
              }}
            >
              {t('demoClock')}
            </button>
          </div>
          <div style={{ height: 24 }} />
        </>
      )}

      <button className="btn btn-destructive btn-full" onClick={() => setConfirmOpen(true)}>
        {t('clearData')}
      </button>

      <p className="t-h3" style={{ margin: '32px 0 8px' }}>{t('about')}</p>
      <div className="card" style={{ padding: 16 }}>
        <p className="t-small" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span className="txt-secondary">{t('rulesVersion')}</span>
          <span className="t-mono">{config?.ruleSetVersion ?? '—'}</span>
        </p>
        <p className="t-small" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
          <span className="txt-secondary">{t('contractVersion')}</span>
          <span className="t-mono">{config?.contractVersion ?? '—'}</span>
        </p>
        <p className="t-small" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
          <span className="txt-secondary">{t('releaseSha')}</span>
          <button
            className="t-mono"
            style={{ background: 'transparent', border: 'none', color: 'var(--brand)', cursor: 'pointer', textDecoration: 'underline' }}
            onClick={async () => {
              await navigator.clipboard.writeText(config?.releaseSha ?? 'dev')
              toast.show({ message: tc('copied') })
            }}
          >
            {config?.releaseSha ?? 'dev'}
          </button>
        </p>
      </div>

      <Link href='/privacy' className='btn btn-ghost btn-full' style={{ marginTop: 16 }}>Privacy</Link>
      <div style={{ marginTop: 24 }}><SiteCredit /></div>

      <Sheet open={confirmOpen} onClose={() => setConfirmOpen(false)} title={t('clearData')} variant="center">
        <p className="t-body txt-secondary">{t('clearWarning')}</p>
        <label className="field-label" htmlFor="typed" style={{ marginTop: 12 }}>{t('clearTyped')}</label>
        <input id="typed" className="field" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button
            className="btn btn-destructive"
            disabled={typed !== 'DELETE'}
            onClick={() => {
              clearStore()
              setConfirmOpen(false)
              setTyped('')
              toast.show({ message: tc('done') })
            }}
          >
            {t('clearData')}
          </button>
          <button className="btn btn-ghost" onClick={() => setConfirmOpen(false)}>{tc('cancel')}</button>
        </div>
      </Sheet>
    </div>
  )
}

function CatSetting() {
  const t = useTranslations('settings')
  const { catOn } = useStore()
  return (
    <div className={ws.row}>
      <span className={ws.rowText}>
        <span id="cat-label" className={ws.rowTitle}>{t('cat')}</span>
        <span className={ws.rowMeta}>{t('catBody')}</span>
      </span>
      <button type="button" role="switch" aria-checked={catOn} aria-labelledby="cat-label" className={ws.switch} onClick={() => setCatOn(!catOn)}>
        <span className={ws.knob} aria-hidden="true" />
      </button>
    </div>
  )
}

function ProfileSettings() {
  const t = useTranslations('settings')
  const tp = useTranslations('onboard.programmes')
  const ts = useTranslations('onboard.about.stages')
  const { profile } = useStore()
  // The store is empty during server render, so the draft starts from the profile once it exists.
  const [edit, setDraft] = useState<Profile | null>(null)
  const [saved, setSaved] = useState(false)
  const draft = edit ?? profile
  if (!profile || !draft) return null
  const valid = draft.displayName.trim().length > 0 && /^[A-Z0-9]{6,12}$/.test(draft.matricNo)
  return (
    <section className={ws.card} aria-labelledby="profile-h">
      <h2 id="profile-h" className={ws.cardTitle}>{t('profile')}</h2>
      <label className={ws.fieldLabel}>{t('name')}
        <input className={ws.input} value={draft.displayName} maxLength={60} onChange={(e) => { setDraft({ ...draft, displayName: e.target.value }); setSaved(false) }} />
      </label>
      <label className={ws.fieldLabel}>{t('email')}
        <input className={ws.input} value={profile.email ?? ''} readOnly aria-readonly="true" dir="ltr" />
      </label>
      <label className={ws.fieldLabel}>{t('matric')}
        <input className={ws.input} value={draft.matricNo} maxLength={12} dir="ltr" onChange={(e) => { setDraft({ ...draft, matricNo: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') }); setSaved(false) }} />
      </label>
      <label className={ws.fieldLabel}>{t('programme')}
        <select className={ws.input} value={draft.programme} onChange={(e) => { setDraft({ ...draft, programme: e.target.value as Profile['programme'] }); setSaved(false) }}>
          {PROGRAMME_CODES.map((c) => <option key={c} value={c}>{c} · {tp(c)}</option>)}
        </select>
      </label>
      <label className={ws.fieldLabel}>{t('stage')}
        <select className={ws.input} value={draft.stage} onChange={(e) => { setDraft({ ...draft, stage: e.target.value as Profile['stage'] }); setSaved(false) }}>
          {STUDY_STAGES.map((c) => <option key={c} value={c}>{ts(c)}</option>)}
        </select>
      </label>
      <button type="button" className={ws.btnPrimary} disabled={!valid} onClick={() => { setProfile({ ...draft, displayName: draft.displayName.trim() }); setSaved(true) }}>
        {saved ? t('saved') : t('save')}
      </button>
    </section>
  )
}

function AccountActions() {
  const t = useTranslations('settings')
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const signOut = async () => {
    setBusy(true)
    try { await fetch('/api/v1/me/sign-out', { method: 'POST' }) } catch { /* offline: still leave */ }
    router.replace('/')
    router.refresh()
  }
  return (
    <section className={ws.card} aria-labelledby="data-h">
      <h2 id="data-h" className={ws.cardTitle}>{t('yourData')}</h2>
      <div className={ws.actions}>
        <a href="/api/v1/me/export" className={ws.btn} download>{t('download')}</a>
        <Link href="/me/password" className={ws.btn}>{t('changePassword')}</Link>
        <Link href="/feedback" className={ws.btn}>{t('feedback')}</Link>
        <Link href="/terms" className={ws.btn}>{t('terms')}</Link>
        <button type="button" className={ws.btnPrimary} onClick={() => void signOut()} disabled={busy} aria-busy={busy}>{t('signOut')}</button>
      </div>
    </section>
  )
}
