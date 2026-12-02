// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'

export const LOCALES = ['en', 'ms', 'zh-Hans', 'ar'] as const
export type Locale = (typeof LOCALES)[number]
export const RTL_LOCALES: readonly Locale[] = ['ar']
export const LocaleSchema = z.enum(LOCALES)

export const LocalizedSchema = z.object({
  en: z.string().min(1),
  ms: z.string().optional(),
  'zh-Hans': z.string().optional(),
  ar: z.string().optional(),
})
export type Localized = z.infer<typeof LocalizedSchema>

export const LocalizedListSchema = z.object({
  en: z.array(z.string()).optional(),
  ms: z.array(z.string()).optional(),
  'zh-Hans': z.array(z.string()).optional(),
  ar: z.array(z.string()).optional(),
})
export type LocalizedList = z.infer<typeof LocalizedListSchema>

/** Missing locale text falls back to English. */
export function pick(text: Localized, locale: Locale): string {
  return text[locale] ?? text.en
}

export const DateStrSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const [y, m, d] = s.split('-').map(Number) as [number, number, number]
    const t = new Date(Date.UTC(y, m - 1, d))
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
  }, 'not a real calendar date')
