// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { LocalizedSchema } from './i18n'

export const FINE_BANDS = ['none', 'w5_7', 'w2_4', 'w0_2'] as const
export type FineBand = (typeof FINE_BANDS)[number]
export const VerificationStatusSchema = z.enum(['verified', 'needs_verification'])
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>

export const RuleSchema = z.object({
  id: z.string().regex(/^R\d{2}$/),
  title: LocalizedSchema,
  summary: LocalizedSchema,
  status: VerificationStatusSchema,
  source: z.string().nullable(),
  verifiedAt: z.string().nullable(),
})
export type Rule = z.infer<typeof RuleSchema>

/** A window matches when minDays <= d and (maxDays is null or d <= maxDays), d = days before expiry. */
export const FineWindowSchema = z.object({
  id: z.string().regex(/^FW\d$/),
  band: z.enum(FINE_BANDS),
  minDays: z.number().int(),
  maxDays: z.number().int().nullable(),
  fineMyr: z.number().int().min(0),
  compoundMinMyr: z.number().int().min(0).nullable(),
  compoundMaxMyr: z.number().int().min(0).nullable(),
  ruleId: z.string().regex(/^R\d{2}$/),
  status: VerificationStatusSchema,
})
export type FineWindow = z.infer<typeof FineWindowSchema>

export const ConflictSchema = z.object({
  id: z.string().regex(/^C\d$/),
  title: LocalizedSchema,
  status: z.enum(['open', 'resolved']),
  /** Rule ids, fine window ids, or the tokens GAP and OVERLAP. */
  affects: z.array(z.string()),
})
export type Conflict = z.infer<typeof ConflictSchema>

export const RuleConstantsSchema = z.object({
  applyByDays: z.number().int(),
  passportWarnMonths: z.number().int(),
  insuranceWindow: z.object({ fromDays: z.number().int(), toDays: z.number().int() }),
  cannotRenewBelowDays: z.number().int(),
  staleAfterDays: z.number().int(),
  handInCandidates: z.array(z.number().int().min(1).max(100)).length(2),
})
export type RuleConstants = z.infer<typeof RuleConstantsSchema>

export const RuleSetSchema = z.object({
  version: z.number().int().min(1),
  publishedAt: z.string(),
  note: z.string().nullable().optional(),
  constants: RuleConstantsSchema,
  rules: z.array(RuleSchema),
  fineWindows: z.array(FineWindowSchema),
  conflicts: z.array(ConflictSchema),
})
export type RuleSet = z.infer<typeof RuleSetSchema>
