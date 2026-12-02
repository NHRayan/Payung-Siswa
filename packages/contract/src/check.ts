// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { DateStrSchema } from './i18n'

export const OBLIGATION_TYPES = ['student_pass', 'passport', 'insurance', 'ikad', 'medical_checkup'] as const
export type ObligationType = (typeof OBLIGATION_TYPES)[number]
export const ObligationTypeSchema = z.enum(OBLIGATION_TYPES)

export const CHECK_BANDS = ['none', 'w5_7', 'w2_4', 'w0_2', 'gap', 'overlap', 'expired', 'cannot_renew'] as const
export const WINDOW_STATES = ['not_yet', 'open', 'urgent', 'expired', 'ok', 'warn'] as const
export const REASON_CODES = ['RULE_UNVERIFIED', 'CONFLICT_OPEN', 'GAP', 'OVERLAP', 'STALE_RULE'] as const
export type ReasonCode = (typeof REASON_CODES)[number]
export const ACTIONS = ['wait', 'apply_now', 'renew_soon', 'renew_now', 'contact_office', 'none'] as const

export const CheckInputSchema = z.object({
  type: ObligationTypeSchema,
  expiry: DateStrSchema,
  /** The Kuala Lumpur calendar day. The engine never reads a clock. */
  today: DateStrSchema,
  emgsPercent: z.number().int().min(0).max(100).optional(),
})
export type CheckInput = z.infer<typeof CheckInputSchema>

const MoneyRange = z.object({ minMyr: z.number().int(), maxMyr: z.number().int() })
export const ProofEntrySchema = z.object({
  key: z.string(),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
})
export type ProofEntry = z.infer<typeof ProofEntrySchema>

export const CheckResultSchema = z.object({
  type: ObligationTypeSchema,
  expiry: DateStrSchema,
  today: DateStrSchema,
  daysBeforeExpiry: z.number().int(),
  status: z.enum(['ok', 'needs_verification']),
  band: z.enum(CHECK_BANDS).nullable(),
  window: z.enum(WINDOW_STATES).nullable(),
  applyBy: DateStrSchema.nullable(),
  action: z.enum(ACTIONS),
  fine: MoneyRange.nullable(),
  compound: MoneyRange.nullable(),
  total: MoneyRange.nullable(),
  monthsRemaining: z.number().int().nullable(),
  reasons: z.array(z.enum(REASON_CODES)),
  conflicts: z.array(z.string()),
  proof: z.array(ProofEntrySchema),
  ruleSetVersion: z.number().int(),
})
export type CheckResult = z.infer<typeof CheckResultSchema>

export const HandInResultSchema = z.object({
  resolved: z.literal(false),
  status: z.literal('needs_verification'),
  conflict: z.literal('C2'),
  emgsPercent: z.number().int(),
  candidates: z.array(z.object({ thresholdPercent: z.number().int(), reached: z.boolean() })).length(2),
})
export type HandInResult = z.infer<typeof HandInResultSchema>
