// Author: Nahid Hasan Rayan (NHR)
'use client'
// Header 56px: wordmark, offline chip (when offline), locale switcher, Ask NHR button.
import { useState } from 'react'
import { Globe, MessageSquare } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Umbrella } from 'lucide-react'
import { Sheet } from './Sheet'
import { usePathname as useNavPathname, Link as NavLink } from '@/i18n/navigation'
import { useOffline } from './Offline'
import { demoClockValue } from '@/lib/useToday'
import { useNhr } from './NhrSheet'

const LOCALE_NAMES: Record<string, string> = { en: 'English', ms: 'Bahasa Melayu', 'zh-Hans': '中文', ar: 'العربية' }

export function AppHeader({ locale, staging }: { locale: string; staging: boolean }) {
  const t = useTranslations('header')
  const ta = useTranslations('common')
  const [localeOpen, setLocaleOpen] = useState(false)
  const [offlineOpen, setOfflineOpen] = useState(false)
  const { offline, firstOfflineMoment, clearFirstOfflineMoment } = useOffline()
  const pathname = useNavPathname()
  const { open: openNhr } = useNhr()
  const demo = typeof window !== 'undefined' ? demoClockValue() : null
  const [demoClock] = useState(() => demo)

  // NHR is a header button, never a tab, never a floating bubble.
  const showNhr = !pathname.startsWith('/admin')

  return (
    <header className="app-header">
      <NavLink href="/" className="wordmark">
        <Umbrella size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: 'var(--brand)' }} />
        Payung
      </NavLink>
      {staging && <span className="env-badge">{ta('environmentStaging')}</span>}
      {offline && (
        <button className="offline-chip" onClick={() => setOfflineOpen(true)}>
          <span aria-hidden="true">◔</span>
          <span className="t-small">{t('offline')}</span>
        </button>
      )}
      {demoClock && !offline && (
        <span className="t-caption txt-muted" style={{ padding: '2px 8px' }}>
          {t('demoClock', { date: demoClock })}
        </span>
      )}
      <span style={{ flex: 1 }} />
      {showNhr && (
        <button className="btn btn-link" onClick={() => openNhr(null)} style={{ gap: 6 }}>
          <MessageSquare size={18} strokeWidth={1.5} aria-hidden="true" />
          <span className="t-small">{t('askNhr')}</span>
        </button>
      )}
      <button className="btn btn-ghost" style={{ padding: 8 }} aria-haspopup="dialog" aria-expanded={localeOpen} aria-label={t('locale')} onClick={() => setLocaleOpen(true)}>
        <Globe size={20} strokeWidth={1.5} aria-hidden="true" />
      </button>

      <Sheet open={localeOpen} onClose={() => setLocaleOpen(false)} title={t('locale')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {Object.entries(LOCALE_NAMES).map(([code, name]) => (
            <a
              key={code}
              href={`/${code}${pathname}`}
              className="btn btn-ghost"
              style={code === locale ? { background: 'var(--brand-tint)', borderColor: 'var(--brand)', color: 'var(--brand)' } : undefined}
              aria-current={code === locale ? 'true' : undefined}
              dir={code === 'ar' ? 'rtl' : 'ltr'}
            >
              {name}
            </a>
          ))}
        </div>
      </Sheet>

      <Sheet open={offlineOpen} onClose={() => setOfflineOpen(false)} title={t('offlineSheetTitle')}>
        <p className="t-body txt-secondary">{t('offlineSheet1')}</p>
        <p className="t-body txt-secondary">{t('offlineSheet2')}</p>
        <p className="t-body txt-secondary">{t('offlineSheet3')}</p>
      </Sheet>

      {firstOfflineMoment && (
        <div
          role="status"
          className="offline-banner"
          style={{ position: 'fixed', top: 64, insetInline: 16, maxWidth: 448, marginInline: 'auto', zIndex: 35 }}
          onClick={clearFirstOfflineMoment}
        >
          {t('offlineFull')}
        </div>
      )}
    </header>
  )
}
