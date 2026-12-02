// Author: Nahid Hasan Rayan (NHR)
import type { Locale } from '@payung/contract'

const INTL_LOCALE: Record<string, string> = { en: 'en-GB', ms: 'ms-MY', 'zh-Hans': 'zh-CN', ar: 'ar-MY' }

function intlLocale(locale: string): string {
  return INTL_LOCALE[locale] ?? 'en-GB'
}

export function longDate(dateStr: string, locale: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(Date.UTC(y, m - 1, d)))
}

export function shortDate(dateStr: string, locale: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short' }).format(new Date(Date.UTC(y, m - 1, d)))
}

export function money(range: { minMyr: number; maxMyr: number }): string {
  if (range.minMyr === range.maxMyr) return `RM${range.minMyr.toLocaleString('en-MY')}`
  return `RM${range.minMyr.toLocaleString('en-MY')}–${range.maxMyr.toLocaleString('en-MY')}`
}

export function clockTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(iso))
}

export function obligationDays(dateStr: string, today: string): number {
  const [ey, em, ed] = dateStr.split('-').map(Number)
  const [ty, tm, td] = today.split('-').map(Number)
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(ty, tm - 1, td)) / 86_400_000)
}

export type { Locale }

