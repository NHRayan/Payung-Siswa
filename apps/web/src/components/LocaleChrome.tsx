// Author: Nahid Hasan Rayan (NHR)
'use client'

import { useEffect, type ReactNode } from 'react'
import { usePathname } from '@/i18n/navigation'
import { AppHeader } from '@/components/AppHeader'
import { Sidebar, TabBar } from '@/components/TabBar'
import { Providers } from '@/components/Providers'
import { ConsentSheet } from '@/components/ConsentSheet'
import { PwaRuntime } from '@/components/pwa'
import styles from '@/styles/locale-chrome.module.css'

type LocaleChromeProps = {
  children: ReactNode
  locale: string
  staging: boolean
  skipLabel: string
}

/** Keeps the public homepage independent from student-app runtime providers. */
export function LocaleChrome({ children, locale, staging, skipLabel }: LocaleChromeProps) {
  const pathname = usePathname()
  const isMarketingLanding = pathname === '/'

  useEffect(() => {
    // The root layout owns the document element; apply the validated route locale after hydration.
    document.documentElement.lang = locale
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
  }, [locale])

  if (isMarketingLanding) {
    return (
      <>
        <a href="#main" className="skip-link">{skipLabel}</a>
        <main id="main" className={styles.marketingMain} tabIndex={-1}>
          {children}
        </main>
      </>
    )
  }

  // App providers, local-store subscriptions, consent UI and PWA runtime are
  // intentionally mounted only on student-workspace routes, not on marketing.
  return (
    <Providers>
      <>
        <a href="#main" className="skip-link">{skipLabel}</a>
        <div className="app-shell">
          <Sidebar />
          <div>
            <AppHeader locale={locale} staging={staging} />
            <main id="main" className="main" tabIndex={-1}>
              {children}
            </main>
          </div>
        </div>
        <TabBar />
        <ConsentSheet privacyVersion="2026-12-01" remindersEnabled={false} />
        <PwaRuntime />
      </>
    </Providers>
  )
}