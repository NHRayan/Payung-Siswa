// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { LocaleSchema, DateStrSchema } from './i18n'

// Mirrors the check constraint on public.consents. The browser holds scope
// meaning; the server only stores the grant and its version.
export const CONSENT_SCOPES = ['telemetry', 'email_reminders', 'share_with_office', 'assistant', 'product_updates', 'nhr_memory', 'nhr_improve'] as const
export type ConsentScope = (typeof CONSENT_SCOPES)[number]
export const ConsentScopeSchema = z.enum(CONSENT_SCOPES)

export const CONSENT_SCHEMA_VERSION = 1

export const CAMPUS = ['kl', 'jb', 'other'] as const
export const CampusSchema = z.enum(CAMPUS)
export const PROGRAMME_LEVELS = ['undergraduate', 'postgraduate_coursework', 'postgraduate_research', 'other'] as const
export const ProgrammeLevelSchema = z.enum(PROGRAMME_LEVELS)

/** Reminder channels and lead-day choices the account screen can set. */
export const REMINDER_LEADS = [3, 7, 14] as const
export type ReminderLead = (typeof REMINDER_LEADS)[number]
export const ReminderLeadSchema = z.union([z.literal(3), z.literal(7), z.literal(14)])
export const ReminderPrefsSchema = z.object({
  email: z.boolean().optional(),
  leadDays: z.array(ReminderLeadSchema).max(4).optional(),
})
export type ReminderPrefs = z.infer<typeof ReminderPrefsSchema>

export const MeProfileSchema = z.object({
  id: z.string(),
  email: z.string(),
  locale: LocaleSchema,
  campus: CampusSchema.nullable(),
  faculty: z.string().max(120).nullable(),
  programmeLevel: ProgrammeLevelSchema.nullable(),
  intake: z.string().regex(/^\d{4}-\d{2}$/).nullable(),
  shareWithOffice: z.boolean(),
  reminderPrefs: ReminderPrefsSchema,
  privacyVersion: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type MeProfile = z.infer<typeof MeProfileSchema>

/** Whitelisted PUT /me columns; every other field is ignored (strict shape, not error). */
export const MeUpdateSchema = z.object({
  locale: LocaleSchema.optional(),
  campus: CampusSchema.nullable().optional(),
  faculty: z.string().max(120).nullable().optional(),
  programmeLevel: ProgrammeLevelSchema.nullable().optional(),
  intake: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .nullable()
    .optional(),
  shareWithOffice: z.boolean().optional(),
  reminderPrefs: ReminderPrefsSchema.optional(),
})
export type MeUpdate = z.infer<typeof MeUpdateSchema>

export const ConsentsUpsertRequestSchema = z.object({
  schemaVersion: z.literal(CONSENT_SCHEMA_VERSION),
  privacyVersion: z.string().min(1).max(40),
  scopes: z.array(z.object({ scope: ConsentScopeSchema, granted: z.boolean() })).max(8),
})
export type ConsentsUpsertRequest = z.infer<typeof ConsentsUpsertRequestSchema>

export const ConsentsStateSchema = z.object({
  privacyVersion: z.string().nullable(),
  scopes: z.array(ConsentScopeSchema),
})
export type ConsentsState = z.infer<typeof ConsentsStateSchema>

/** Ask for the renewal roadmap summary email. Dates are recomputed on the server from the expiry. */
export const RoadmapSummaryRequestSchema = z.object({
  expiry: DateStrSchema,
  displayName: z.string().trim().min(1).max(60).optional(),
  locale: LocaleSchema.optional(),
}).strict()
export type RoadmapSummaryRequest = z.infer<typeof RoadmapSummaryRequestSchema>
export const RoadmapSummaryResponseSchema = z.object({ ok: z.literal(true), queued: z.boolean() })
