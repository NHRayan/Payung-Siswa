// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'

/** Exactly nine steps, in this order. Mirrors public.journey_steps_valid in the database. */
export const JOURNEY_STEP_KEYS = [
  'gather_documents',
  'pay_fees',
  'submit_application',
  'emgs_processing',
  'passport_hand_in',
  'passport_returned',
  'immigration_stamp',
  'collect_pass',
  'update_records',
] as const
export type JourneyStepKey = (typeof JOURNEY_STEP_KEYS)[number]

export const JourneyStepSchema = z.object({
  key: z.enum(JOURNEY_STEP_KEYS),
  status: z.enum(['todo', 'done', 'skipped']),
  startedAt: z.string().optional(),
  doneAt: z.string().optional(),
  updatedBy: z.string().optional(),
})
export type JourneyStep = z.infer<typeof JourneyStepSchema>

export const JourneyStepsSchema = z
  .array(JourneyStepSchema)
  .length(9)
  .refine((steps) => steps.every((s, i) => s.key === JOURNEY_STEP_KEYS[i]), 'steps must follow the fixed order')
