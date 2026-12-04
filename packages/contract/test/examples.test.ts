// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  ConfigSchema, RuleSetSchema, CheckResultSchema, OfficeSchema, HelpTaskSchema, KitSnapshotSchema,
  SearchIndexSchema, KnowledgePackSchema, ProblemRequestSchema, ProblemResponseSchema, ErrorBodySchema,
  AssistantReplyLiteSchema, SyncClaimRequestSchema, SyncClaimResponseSchema, TelemetryBatchSchema, ClientErrorSchema,
  MeProfileSchema, MeUpdateSchema, ConsentsUpsertRequestSchema, ConsentsStateSchema,
  AdminOverviewSchema, AdminHealthSchema, AdminUserRowSchema, ErrorGroupSchema, AdminProblemSchema,
  AdminSettingsSchema, AdminSettingsUpdateSchema, ErrorGroupPatchSchema, AdminProblemPatchSchema,
  SignInRequestSchema, VerifyRequestSchema, VerifyResponseSchema,
  AppointmentBookRequestSchema, CaseOpenRequestSchema, AppointmentActionRequestSchema,
  ERROR_CODES,
} from '../src'
import { z } from 'zod'

const dir = join(__dirname, '..', 'examples')
const schemaFor = (file: string): z.ZodTypeAny | null => {
  if (file === 'config.json') return ConfigSchema
  if (file === 'rules-current.json') return RuleSetSchema
  if (file.startsWith('check-')) return CheckResultSchema
  if (file === 'offices.json') return z.array(OfficeSchema)
  if (file === 'help-tasks.json') return z.array(HelpTaskSchema)
  if (file === 'kit-snapshot.json') return KitSnapshotSchema
  if (file.startsWith('search-index.')) return SearchIndexSchema
  if (file === 'assistant-knowledge.json') return KnowledgePackSchema
  if (file === 'assistant-reply.lite.json') return AssistantReplyLiteSchema
  if (file === 'problem-request.json') return ProblemRequestSchema
  if (file === 'problem-response.json') return ProblemResponseSchema
  if (file === 'sync-claim-request.json') return SyncClaimRequestSchema
  if (file === 'sync-claim-response.json') return SyncClaimResponseSchema
  if (file === 'telemetry-events.json') return TelemetryBatchSchema
  if (file === 'telemetry-error.json') return ClientErrorSchema
  if (file === 'me.json') return z.object({ profile: MeProfileSchema, consents: ConsentsStateSchema })
  if (file === 'me-update-request.json') return MeUpdateSchema
  if (file === 'consents-request.json') return ConsentsUpsertRequestSchema
  if (file === 'consents-response.json') return ConsentsStateSchema
  if (file === 'admin-overview.json') return AdminOverviewSchema
  if (file === 'admin-health.json') return AdminHealthSchema
  if (file === 'admin-users.json') return z.object({ data: z.array(AdminUserRowSchema), nextCursor: z.string().nullable() })
  if (file === 'admin-errors.json') return z.array(ErrorGroupSchema)
  if (file === 'admin-problems.json') return z.array(AdminProblemSchema)
  if (file === 'admin-settings.json') return AdminSettingsSchema
  if (file === 'admin-settings-request.json') return AdminSettingsUpdateSchema
  if (file === 'admin-error-patch-request.json') return ErrorGroupPatchSchema
  if (file === 'admin-problem-patch-request.json') return AdminProblemPatchSchema
  if (file === 'admin-user-patch-request.json') return z.object({ disabled: z.boolean() })
  if (file === 'assistant-feedback-request.json') return z.object({
    replyId: z.string().min(1).max(64), helpful: z.boolean(),
    reason: z.enum(['wrong', 'unclear', 'missing', 'other']).optional(),
    locale: z.enum(['en', 'ms', 'zh-Hans', 'ar']).optional(),
  })
  if (file === 'appointments-book-request.json') return AppointmentBookRequestSchema
  if (file === 'cases-open-request.json') return CaseOpenRequestSchema
  if (file === 'staff-appointment-action-request.json') return AppointmentActionRequestSchema
  if (file === 'me-sign-in-request.json') return SignInRequestSchema
  if (file === 'me-verify-request.json') return VerifyRequestSchema
  if (file === 'me-verify-response.json') return VerifyResponseSchema
  if (file.startsWith('error-')) return ErrorBodySchema
  return null
}

describe('published examples match the contract', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'))
  it('has examples', () => expect(files.length).toBeGreaterThan(25))
  it.each(files)('%s', (file) => {
    const schema = schemaFor(file)
    expect(schema, `no schema mapped for ${file}`).not.toBeNull()
    const r = (schema as z.ZodTypeAny).safeParse(JSON.parse(readFileSync(join(dir, file), 'utf8')))
    expect(r.success, r.success ? '' : JSON.stringify(r.error.issues)).toBe(true)
  })
  it('has one check example per band and reason code (14)', () => {
    expect(files.filter((f) => f.startsWith('check-')).length).toBe(14)
  })
  it('has an error body for every code', () => {
    for (const c of ERROR_CODES) expect(files).toContain(`error-${c}.json`)
  })
  it('kit snapshot has guide 1 with 12 steps', () => {
    const snap = JSON.parse(readFileSync(join(dir, 'kit-snapshot.json'), 'utf8'))
    expect(snap.items.find((i: { id: string }) => i.id === 'guide-student-pass-renewal').guide.steps).toHaveLength(12)
  })
})
