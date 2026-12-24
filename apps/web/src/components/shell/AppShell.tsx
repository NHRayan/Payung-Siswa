// Author: Nahid Hasan Rayan (NHR)
'use client'
// Student workspace shell: Night sidebar on desktop, a light top bar, and five bottom tabs on phones.
import { useEffect, useState, type ReactNode, useCallback } from 'react'
import { useTranslations } from 'next-intl'
import {
  Home, Route, Inbox, Building2, Briefcase, MessageCircle, Plus, Globe, Menu, Search, WifiOff, GraduationCap, Stethoscope, MessageSquareHeart,
} from 'lucide-react'
import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { readStore } from '@/lib/repo'
import { Sheet } from '@/components/Sheet'
import { useOffline } from '@/components/Offline'
import { useNhr } from '@/components/NhrSheet'
import { PayungMark, Wordmark } from '@/components/canopy/Canopy'
import { useStore } from '@/lib/useStore'
import { facultyOf } from '@/lib/faculty'
import { CommandPalette, usePaletteShortcut } from './CommandPalette'
import { PushSync } from '@/components/PushSync'
import { useStaffAccess } from '@/lib/useStaffAccess'
import styles from '@/styles/shell.module.css'

export const LOCALE_NAMES: Record<string, string> = { en: 'English', ms: 'Bahasa Melayu', 'zh-Hans': '中文', ar: 'العربية' }

type Item = { href: string; key: string; Icon: typeof Home; match: (p: string) => boolean }

const ITEMS: Item[] = [
  { href: '/home', key: 'home', Icon: Home, match: (p) => p === '/home' },
  { href: '/plan', key: 'journey', Icon: Route, match: (p) => p.startsWith('/plan') || p.startsWith('/roadmap') },
  { href: '/requests', key: 'requests', Icon: Inbox, match: (p) => p.startsWith('/requests') },
  { href: '/academic', key: 'academic', Icon: GraduationCap, match: (p) => p.startsWith('/academic') },
  { href: '/offices', key: 'offices', Icon: Building2, match: (p) => p.startsWith('/offices') },
  { href: '/medical', key: 'medical', Icon: Stethoscope, match: (p) => p.startsWith('/medical') },
  { href: '/help', key: 'askNhr', Icon: MessageCircle, match: (p) => p.startsWith('/help') },
]

const item = (key: string) => ITEMS.find((i) => i.key === key)!
const TABS: Item[] = [
  item('home'),
  item('journey'),
  item('askNhr'),
  item('requests'),
  { href: '/more', key: 'more', Icon: Menu, match: (p) => ['/more', '/me', '/academic', '/documents', '/offices', '/medical', '/feedback', '/welcome'].some((x) => p.startsWith(x)) },
]

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || 'P'
}

export function AppShell({ children, locale, staging }: { children: ReactNode; locale: string; staging: boolean }) {
  const t = useTranslations('shell')
  const pathname = usePathname()
  const store = useStore()
  const profile = store.profile
  const [localeOpen, setLocaleOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const openPalette = useCallback(() => setPaletteOpen(true), [])
  usePaletteShortcut(openPalette)
  const { offline } = useOffline()
  const { open: openNhr } = useNhr()
  const router = useRouter()
  const staffRole = useStaffAccess()

  // Account first: a signed-in student without a profile finishes onboarding before anything else.
  useEffect(() => {
    if (!pathname.startsWith('/welcome') && !pathname.startsWith('/me/password') && !readStore().profile) router.replace('/welcome/about')
  }, [pathname, router])

  return (
    <div className={styles.shell}>
      <nav className={styles.sidebar} aria-label={t('primary')}>
        <Link href="/home" className={styles.brand}>
          <Wordmark onNight sub="UTM Kuala Lumpur" />
        </Link>
        <Link href="/requests/new" className={styles.newRequest}>
          <Plus size={18} strokeWidth={2} aria-hidden="true" />
          {t('newRequest')}
        </Link>
        <ul className={styles.navList}>
          {ITEMS.map(({ href, key, Icon, match }) => (
            <li key={key}>
              <Link href={href} className={styles.navItem} aria-current={match(pathname) ? 'page' : undefined}>
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                {t(`nav.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
        <div className={styles.sidebarFoot}>
          {staffRole && (
            <a href="/staff" className={`${styles.navItem} ${styles.workspace}`}>
              <Briefcase size={18} strokeWidth={1.75} aria-hidden="true" />
              {t(`workspace.${staffRole}`)}
            </a>
          )}
          <Link href="/feedback" className={styles.navItem} aria-current={pathname.startsWith('/feedback') ? 'page' : undefined}>
            <MessageSquareHeart size={18} strokeWidth={1.75} aria-hidden="true" />
            {t('feedback')}
          </Link>
          <Link href="/me/settings" className={styles.profileRow}>
            <span className={styles.avatar} aria-hidden="true">{initials(profile?.displayName ?? '')}</span>
            <span className={styles.profileText}>
              <span className={styles.profileName}>{profile?.displayName ?? t('yourProfile')}</span>
              <span className={styles.profileMeta}>{profile ? `${facultyOf(profile.programme)} · ${profile.programme} · ${t(`stage.${profile.stage}`)}` : t('finishSetup')}</span>
            </span>
          </Link>
          <p className={styles.madeBy}>{t('madeBy')} · © 2026</p>
        </div>
      </nav>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <Link href="/home" className={styles.topBrand} aria-label="Payung Siswa">
            <PayungMark size={32} />
          </Link>
          {staging && <span className="env-badge">{t('staging')}</span>}
          {offline && (
            <span className={styles.offline} role="status">
              <WifiOff size={16} aria-hidden="true" />
              {t('offline')}
            </span>
          )}
          <span className={styles.spacer} />
          <button type="button" className={styles.search} onClick={() => setPaletteOpen(true)} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K /">
            <Search size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{t('search')}</span>
            <kbd className={styles.kbd}>Ctrl K</kbd>
          </button>
          <button type="button" className={`${styles.topButton} ${styles.searchIcon}`} onClick={openPalette} aria-label={t('search')}>
            <Search size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button type="button" className={styles.topButton} onClick={() => openNhr(null)}>
            <MessageCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className={styles.hideSm}>{t('nav.askNhr')}</span>
          </button>
          <button
            type="button"
            className={styles.topButton}
            aria-haspopup="dialog"
            aria-expanded={localeOpen}
            onClick={() => setLocaleOpen(true)}
          >
            <Globe size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className={styles.hideSm}>{LOCALE_NAMES[locale]}</span>
            <span className="sr-only">{t('language')}</span>
          </button>
        </header>

        <main id="main" className={styles.content} tabIndex={-1}>
          {children}
        </main>
      </div>

      <nav className={styles.tabs} aria-label={t('primary')} data-tabbar="">
        {TABS.map(({ href, key, Icon, match }) => (
          <Link key={key} href={href} className={styles.tab} aria-current={match(pathname) ? 'page' : undefined}>
            <Icon size={21} strokeWidth={1.75} aria-hidden="true" />
            <span>{t(`tabs.${key}`)}</span>
          </Link>
        ))}
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <PushSync />
      <Sheet open={localeOpen} onClose={() => setLocaleOpen(false)} title={t('language')}>
        <div className={styles.localeList}>
          {Object.entries(LOCALE_NAMES).map(([code, name]) => (
            <a
              key={code}
              href={`/${code}${pathname}`}
              className={styles.localeOption}
              aria-current={code === locale ? 'true' : undefined}
              lang={code}
              dir={code === 'ar' ? 'rtl' : 'ltr'}
            >
              {name}
            </a>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
