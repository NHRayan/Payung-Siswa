// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { LocaleSchema } from './i18n'

export const EVENT_NAMES = [
  'app_open', 'check_run', 'kit_open', 'guide_step_done', 'search',
  'assistant_ask', 'locale_change', 'contact_open', 'office_open', 'map_open',
] as const

/** Props named like these are rejected outright. Free text and dates never enter telemetry. */
export const FORBIDDEN_PROP_KEY = /(mail|expiry|date|passport|phone|name|message|text|note|free|address)/i

const PropValue = z.union([
  z.string().max(40).regex(/^[A-Za-z0-9_.:-]+$/),
  z.number().finite(),
  z.boolean(),
])

export const TelemetryEventSchema = z.object({
  name: z.enum(EVENT_NAMES),
  props: z
    .record(z.string().regex(/^[a-z][a-zA-Z0-9_]{0,29}$/), PropValue)
    .default({})
    .refine((p) => Object.keys(p).every((k) => !FORBIDDEN_PROP_KEY.test(k)), 'forbidden prop name'),
  /** Only for name = search. The server decides whether the text may be stored. */
  q: z.string().max(200).optional(),
  hits: z.number().int().min(0).max(10000).optional(),
})
export type TelemetryEvent = z.infer<typeof TelemetryEventSchema>

export const TelemetryBatchSchema = z.object({
  anonId: z.string().regex(/^[a-z0-9-]{8,64}$/),
  telemetryEnabled: z.boolean(),
  locale: LocaleSchema.optional(),
  events: z.array(TelemetryEventSchema).min(1).max(20),
})
export type TelemetryBatch = z.infer<typeof TelemetryBatchSchema>

export const ClientErrorSchema = z.object({
  message: z.string().min(1).max(300),
  stack: z.string().max(2000).optional(),
  route: z.string().max(120),
  release: z.string().max(60).optional(),
})
export type ClientError = z.infer<typeof ClientErrorSchema>
