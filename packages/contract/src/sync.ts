// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { DateStrSchema } from './i18n'
import { ObligationTypeSchema } from './check'
import { JourneyStepsSchema } from './journeys'

export const SYNC_SCHEMA_VERSION = 1

export const SyncItemSchema = z.object({
  type: ObligationTypeSchema,
  expiry: DateStrSchema.refine((d) => d >= '2000-01-01' && d <= '2100-12-31'),
  label: z.string().max(80).nullable().optional(),
  updatedAt: z.string().datetime(),
  journey: z
    .object({ emgsPercent: z.number().int().min(0).max(100).nullable().optional(), steps: JourneyStepsSchema })
    .optional(),
})
export const SyncClaimRequestSchema = z.object({
  schemaVersion: z.literal(SYNC_SCHEMA_VERSION),
  items: z.array(SyncItemSchema).min(1).max(50),
})
export type SyncClaimRequest = z.infer<typeof SyncClaimRequestSchema>

export const SyncClaimResponseSchema = z.object({
  changes: z
    .array(
      z.object({
        index: z.number().int(),
        action: z.enum(['created', 'updated', 'unchanged', 'skipped']),
        obligationId: z.string().nullable(),
        reason: z.string().optional(),
      }),
    )
    .max(50),
})
export type SyncClaimResponse = z.infer<typeof SyncClaimResponseSchema>
