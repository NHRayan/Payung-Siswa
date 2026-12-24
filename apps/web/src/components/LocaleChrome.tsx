// Author: Nahid Hasan Rayan (NHR)
'use client'

import { useEffect, type ReactNode } from 'react'
import { usePathname } from '@/i18n/navigation'
import { AppShell } from '@/components/shell/AppShell'
import { Providers } from '@/components/Providers'
import { ConsentSheet } from '@/components/ConsentSheet'
import { PwaRuntime } from '@/components/pwa'
import { CatHost } from '@/components/pets/WalkingCat'
import { FacultyMessages } from '@/components/FacultyMessages'
import { PRIVACY_VERSION } from '@/lib/repo'
import { view } from '@/lib/usage'
import styles from '@/styles/locale-chrome.module.css'

type LocaleChromeProps = {
  children: ReactNode
  locale: string
  staging: boolean
  skipLabel: string
}

/** Full-screen steps: account creation, onboarding and the scanner carry their own layout. */
const FOCUS_ROUTES = [/^\/sign-in$/, /^\/me\/sign-in$/, /^\/welcome\/about$/, /^\/documents\/scan$/, /^\/terms$/, /^\/privacy$/, /^\/auth\/callback$/, /^\/me\/password$/]

export function LocaleChrome({ children, locale, staging, skipLabel }: LocaleChromeProps) {
  const pathname = usePathname()
  const isMarketingLanding = pathname === '/'
  const isFocus = FOCUS_ROUTES.some((r) => r.test(pathname))

  // Anonymous page counts for the admin's "what students use" view.
  useEffect(() => { view(pathname) }, [pathname])

  useEffect(() => {
    // If Supabase sent the student to the site root (redirect URL not allow-listed), finish sign-in anyway.
    const hash = window.location.hash
    if ((hash.includes('access_token=') || hash.includes('error_code=')) && pathname !== '/auth/callback') {
      window.location.replace(`/${locale}/auth/callback${hash}`)
    }
  }, [locale, pathname])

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
        <CatHost />
      </>
    )
  }

  if (isFocus) {
    return (
      <Providers>
        <FacultyMessages>
          <a href="#main" className="skip-link">{skipLabel}</a>
          <main id="main" className={styles.focusMain} tabIndex={-1}>
            {children}
          </main>
          <CatHost />
        </FacultyMessages>
      </Providers>
    )
  }

  // App providers, local-store subscriptions, consent UI and PWA runtime mount only in the workspace.
  return (
    <Providers>
      <FacultyMessages>
        <a href="#main" className="skip-link">{skipLabel}</a>
        <AppShell locale={locale} staging={staging}>
          {children}
        </AppShell>
        <ConsentSheet privacyVersion={PRIVACY_VERSION} remindersEnabled={false} />
        <PwaRuntime />
        <CatHost />
      </FacultyMessages>
    </Providers>
  )
}
