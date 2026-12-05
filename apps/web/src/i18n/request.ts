// Author: Nahid Hasan Rayan (NHR)
import { getRequestConfig } from 'next-intl/server'
import { cookies } from 'next/headers'
import { routing } from './routing'
import type { Locale } from '@payung/contract'

type Messages = { [key: string]: unknown }

/** Untranslated keys fall back to English, so a new screen never shows a raw key while translation catches up. */
function withFallback(base: Messages, own: Messages): Messages {
  const out: Messages = { ...base }
  for (const [k, v] of Object.entries(own)) {
    const b = base[k]
    const nested = (x: unknown): x is Messages => typeof x === 'object' && x !== null && !Array.isArray(x)
    out[k] = nested(v) && nested(b) ? withFallback(b, v) : v
  }
  return out
}

export default getRequestConfig(async ({ requestLocale }) => {
  // Priority: URL segment → cookie → profile-less default. Spec §4 route structure.
  let locale = await requestLocale
  if (!locale || !routing.locales.includes(locale as Locale)) {
    const jar = await cookies()
    locale = jar.get('payung-locale')?.value ?? 'en'
    if (!routing.locales.includes(locale as Locale)) locale = 'en'
  }
  const en = (await import('../../messages/en.json')).default as unknown as Messages
  const messages = locale === 'en' ? en : withFallback(en, (await import(`../../messages/${locale}.json`)).default as unknown as Messages)
  return { locale, messages }
})
