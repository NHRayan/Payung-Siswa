// Author: Nahid Hasan Rayan (NHR)
import { NextIntlClientProvider, hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { LocaleChrome } from '@/components/LocaleChrome'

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
  const t = await getTranslations({ locale, namespace: 'nav' })
  const staging = process.env.NODE_ENV !== 'production'

  // The root app layout owns <html> and <body>. Keeping this nested layout
  // fragment-only prevents duplicate document roots and hydration mismatches.
  return (
    <NextIntlClientProvider>
      <LocaleChrome locale={locale} staging={staging} skipLabel={t('skip')}>
        {children}
      </LocaleChrome>
    </NextIntlClientProvider>
  )
}