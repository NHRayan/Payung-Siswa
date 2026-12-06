// Author: Nahid Hasan Rayan (NHR)
// Admin (Slice C) contract: the owner panel's read shapes and write requests.
// Every admin route is behind requireAdmin (admins row + aal2) and audits writes.
import { z } from 'zod'
import { ConsentScopeSchema } from './account'

export const ADMIN_SCHEMA_VERSION = 1

export const PROBLEM_STATUSES = ['open', 'replied', 'resolved', 'spam'] as const
export const ProblemStatusSchema = z.enum(PROBLEM_STATUSES)

export const ERROR_STATUSES = ['open', 'resolved', 'ignored'] as const
export const ErrorStatusSchema = z.enum(ERROR_STATUSES)

// The settings document is the whole app_settings table as one JSON object:
// booleans and small numbers only, no secrets, no free text.
export const AdminSettingsSchema = z.object({
  maintenance: z.boolean(),
  accounts_required: z.boolean(),
  telemetry_enabled: z.boolean(),
  assistant_mode: z.enum(['off', 'lite', 'ai']),
  email_daily_budget: z.number().int().min(0).max(1000),
  privacy_version: z.string().min(1).max(40),
  flags: z.record(z.string(), z.boolean()),
})
export type AdminSettings = z.infer<typeof AdminSettingsSchema>

export const AdminSettingsUpdateSchema = z.object({
  schemaVersion: z.literal(ADMIN_SCHEMA_VERSION),
  settings: AdminSettingsSchema,
})
export type AdminSettingsUpdate = z.infer<typeof AdminSettingsUpdateSchema>

export const ErrorGroupSchema = z.object({
  fingerprint: z.string(),
  source: z.string(),
  route: z.string().nullable(),
  message: z.string(),
  topFrame: z.string().nullable(),
  status: ErrorStatusSchema,
  regressed: z.boolean(),
  count: z.number().int(),
  firstSeen: z.string(),
  lastSeen: z.string(),
  resolvedAt: z.string().nullable(),
})
export type ErrorGroup = z.infer<typeof ErrorGroupSchema>

export const ErrorGroupPatchSchema = z.object({
  schemaVersion: z.literal(ADMIN_SCHEMA_VERSION),
  status: ErrorStatusSchema,
})
export type ErrorGroupPatch = z.infer<typeof ErrorGroupPatchSchema>

export const AdminProblemSchema = z.object({
  id: z.string(),
  type: z.string(),
  message: z.string(),
  page: z.string().nullable(),
  locale: z.string().nullable(),
  email: z.string().nullable(),
  status: ProblemStatusSchema,
  adminNotes: z.string().nullable(),
  replyRequested: z.boolean(),
  quotable: z.boolean(),
  createdAt: z.string(),
})
export type AdminProblem = z.infer<typeof AdminProblemSchema>

export const AdminProblemPatchSchema = z.object({
  schemaVersion: z.literal(ADMIN_SCHEMA_VERSION),
  status: ProblemStatusSchema.optional(),
  adminNotes: z.string().max(2000).nullable().optional(),
})
export type AdminProblemPatch = z.infer<typeof AdminProblemPatchSchema>

export const AdminUserRowSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string().nullable().optional(),
  matricNo: z.string().nullable().optional(),
  locale: z.string(),
  campus: z.string().nullable(),
  disabled: z.boolean(),
  createdAt: z.string(),
  lastSeenAt: z.string().nullable(),
  obligationCount: z.number().int(),
  consentScopes: z.array(ConsentScopeSchema),
})
export type AdminUserRow = z.infer<typeof AdminUserRowSchema>

export const AdminOverviewSchema = z.object({
  dailyStats: z.array(
    z.object({
      day: z.string(),
      signups: z.number().int(),
      visitors: z.number().int(),
      checkRuns: z.number().int(),
      kitOpens: z.number().int(),
      assistant: z.number().int(),
      apiP50Ms: z.number().int().nullable(),
      apiP95Ms: z.number().int().nullable(),
    }),
  ),
  users: z.number().int(),
  openProblems: z.number().int(),
  openErrorGroups: z.number().int(),
  lastCron: z.object({ at: z.string(), ok: z.boolean() }).nullable(),
  versions: z.object({
    contract: z.string(),
    releaseSha: z.string(),
    ruleSet: z.number().int().nullable(),
    kit: z.number().int().nullable(),
  }),
})
export type AdminOverview = z.infer<typeof AdminOverviewSchema>

export const AdminHealthSchema = z.object({
  db: z.object({ latencyMs: z.number().int(), bytes: z.number().int() }),
  largestTables: z.array(z.object({ name: z.string(), bytes: z.number().int() })),
  lastCron: z.object({ at: z.string(), ok: z.boolean(), ageHours: z.number() }).nullable(),
  email: z.object({ sentToday: z.number().int(), budget: z.number().int(), bouncedPct: z.number() }),
  brokenKitLinks: z.number().int(),
  versions: z.object({ releaseSha: z.string(), ruleSet: z.number().int().nullable(), kit: z.number().int().nullable() }),
})
export type AdminHealth = z.infer<typeof AdminHealthSchema>

// Cursor pagination over profiles (created_at, id) so listing is stable and cheap.
export const AdminUsersQuerySchema = z.object({
  q: z.string().max(100).optional(),
  disabled: z.enum(['all', 'yes', 'no']).default('all'),
  cursor: z.string().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
})
export type AdminUsersQuery = z.infer<typeof AdminUsersQuerySchema>
