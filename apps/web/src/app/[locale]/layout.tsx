// Author: Nahid Hasan Rayan (NHR)
import { NextIntlClientProvider, hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { RTL_LOCALES, type Locale } from '@payung/contract'
import { Providers } from '@/components/Providers'
import { AppHeader } from '@/components/AppHeader'
import { TabBar, Sidebar } from '@/components/TabBar'
import { ConsentSheet } from '@/components/ConsentSheet'
import { PwaRuntime } from '@/components/pwa'

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const dir = (RTL_LOCALES as readonly string[]).includes(locale) ? 'rtl' : 'ltr'
  const t = await getTranslations({ locale, namespace: 'nav' })
  const staging = process.env.NODE_ENV !== 'production'

  return (
    <html lang={locale} dir={dir}>
      <body>
        <NextIntlClientProvider>
          <Providers>
            <a href="#main" className="skip-link">{t('skip')}</a>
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
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
