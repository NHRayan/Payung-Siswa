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
import { setCatOn } from '@/lib/repo'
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

      <CatSetting />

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

      <Link href='/me/privacy' className='btn btn-ghost btn-full' style={{ marginTop: 16 }}>Privacy</Link>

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
