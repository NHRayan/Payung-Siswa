// Author: Nahid Hasan Rayan (NHR)
'use client'
// Consent sheet: after the first result, first visit only. All defaults off. Version-aware.
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Sheet } from './Sheet'
import { useStore } from '@/lib/useStore'
import { setConsent } from '@/lib/repo'

export function ConsentSheet({ privacyVersion, remindersEnabled }: { privacyVersion: string; remindersEnabled: boolean }) {
  const t = useTranslations('consent')
  const tc = useTranslations('common')
  const store = useStore()
  const [open, setOpen] = useState(false)
  const [analytics, setAnalytics] = useState(false)
  const [assistantContext, setAssistantContext] = useState(false)

  // Opens when a first result exists AND the stored privacyVersion differs (first visit or version change).
  useEffect(() => {
    if (store.firstResultAt && store.consent.privacyVersion !== privacyVersion) {
      setAnalytics(store.consent.analytics)
      setAssistantContext(store.consent.assistantContext)
      setOpen(true)
    }
  }, [store.firstResultAt, store.consent, privacyVersion])

  const save = () => {
    setConsent({ analytics, assistantContext, privacyVersion })
    setOpen(false)
  }

  return (
    <Sheet open={open} onClose={save} title={t('title')}>
      <ToggleRow
        label={t('analytics')}
        body={t('analyticsBody')}
        checked={analytics}
        onChange={setAnalytics}
      />
      {remindersEnabled && (
        <ToggleRow
          label={t('reminders')}
          body={t('remindersBody')}
          checked={false}
          onChange={() => {}}
        />
      )}
      <ToggleRow
        label={t('assistantContext')}
        body={t('assistantContextBody')}
        checked={assistantContext}
        onChange={setAssistantContext}
      />
      <button className="btn btn-primary btn-full" onClick={save} style={{ marginTop: 16 }}>
        {tc('save')}
      </button>
    </Sheet>
  )
}

function ToggleRow({ label, body, checked, onChange }: { label: string; body: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 0', cursor: 'pointer' }}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        style={{ width: 24, height: 24, accentColor: 'var(--brand)', marginTop: 2 }}
      />
      <span>
        <span className="t-body" style={{ display: 'block', fontWeight: 500 }}>{label}</span>
        <span className="t-small txt-secondary">{body}</span>
      </span>
    </label>
  )
}
