// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { LocaleSchema } from './i18n'

export const ConfigSchema = z.object({
  contractVersion: z.string(),
  releaseSha: z.string(),
  accountsRequired: z.boolean(),
  maintenance: z.boolean(),
  telemetryEnabled: z.boolean(),
  assistantMode: z.enum(['lite', 'ai', 'off']),
  locales: z.array(LocaleSchema),
  rtlLocales: z.array(LocaleSchema),
  ruleSetVersion: z.number().int().nullable(),
  kitVersion: z.number().int().nullable(),
  privacyVersion: z.string(),
  flags: z.record(z.string(), z.boolean()),
})
export type Config = z.infer<typeof ConfigSchema>
