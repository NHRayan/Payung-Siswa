// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { LocaleSchema } from './i18n'

export const PROBLEM_TYPES = ['bug', 'wrong_rule', 'confusing', 'translation', 'feedback', 'wrong_info', 'idea', 'contact', 'other'] as const

export const ProblemRequestSchema = z.object({
  type: z.enum(PROBLEM_TYPES),
  message: z.string().min(1).max(1500),
  page: z.string().max(200).optional(),
  locale: LocaleSchema.optional(),
  email: z.string().email().max(254).optional(),
  replyRequested: z.boolean().default(false),
  quotable: z.boolean().default(false),
  anonId: z.string().regex(/^[a-z0-9-]{8,64}$/).optional(),
  /** Honeypot. Real users never fill it. */
  website: z.string().max(200).optional(),
})
export type ProblemRequest = z.infer<typeof ProblemRequestSchema>

export const ProblemResponseSchema = z.object({ ok: z.literal(true), id: z.string() })
