// Author: Nahid Hasan Rayan (NHR)
import { getRequestConfig } from 'next-intl/server'
import { cookies } from 'next/headers'
import { routing } from './routing'
import type { Locale } from '@payung/contract'

export default getRequestConfig(async ({ requestLocale }) => {
  // Priority: URL segment → cookie → profile-less default. Spec §4 route structure.
  let locale = await requestLocale
  if (!locale || !routing.locales.includes(locale as Locale)) {
    const jar = await cookies()
    locale = jar.get('payung-locale')?.value ?? 'en'
    if (!routing.locales.includes(locale as Locale)) locale = 'en'
  }
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  }
})
