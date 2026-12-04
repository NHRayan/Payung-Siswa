// Author: Nahid Hasan Rayan (NHR)
// Regenerates packages/contract/examples from the seed data and the engine, so examples cannot drift from behaviour.
import { mkdirSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { ERROR_CODES, LOCALES, CONTRACT_VERSION, RTL_LOCALES, type RuleSet, type CheckInput } from '@payung/contract'
import {
  SEED_RULESET, SEED_OFFICES, SEED_TASKS, SEED_KIT, SEED_FAQ, SEED_PUBLISHED_AT, SEED_SETTINGS,
} from '@payung/contract/seed'
import { checkObligation, addDays } from '@payung/engine'
import { buildSearchIndex, buildKnowledgePack } from '@payung/engine/search'
import { matchKnowledge } from '@payung/engine/assistant'

const out = join(process.cwd(), 'packages/contract/examples')
mkdirSync(out, { recursive: true })
for (const f of readdirSync(out)) if (f.endsWith('.json')) unlinkSync(join(out, f))
const write = (name: string, data: unknown) => writeFileSync(join(out, name), JSON.stringify(data, null, 2) + '\n')

const TODAY = '2026-12-01'
const VERIFIED: RuleSet = {
  ...SEED_RULESET,
  rules: SEED_RULESET.rules.map((r) => ({ ...r, status: 'verified' as const, source: 'Official source title', verifiedAt: '2026-12-01' })),
  fineWindows: SEED_RULESET.fineWindows.map((w) => ({ ...w, status: 'verified' as const })),
  conflicts: SEED_RULESET.conflicts.map((c) => ({ ...c, status: 'resolved' as const })),
}
const check = (type: CheckInput['type'], d: number, rs = SEED_RULESET, today = TODAY, expiry?: string) =>
  checkObligation({ type, today, expiry: expiry ?? addDays(today, d) }, rs)

write('config.json', {
  contractVersion: CONTRACT_VERSION, releaseSha: 'dev', accountsRequired: false, maintenance: false,
  telemetryEnabled: true, assistantMode: 'lite', locales: [...LOCALES], rtlLocales: [...RTL_LOCALES],
  ruleSetVersion: 1, kitVersion: 1, privacyVersion: SEED_SETTINGS.privacy_version, flags: SEED_SETTINGS.flags,
})
write('rules-current.json', SEED_RULESET)

write('check-none.json', check('student_pass', 90))
write('check-w5-7.json', check('student_pass', 40))
write('check-w2-4.json', check('student_pass', 20))
write('check-w0-2.json', check('student_pass', 5))
write('check-gap.json', check('student_pass', 31))
write('check-overlap.json', check('student_pass', 14))
write('check-expired.json', check('student_pass', -10))
write('check-cannot-renew.json', check('student_pass', -120))
write('check-w5-7-verified.json', check('student_pass', 40, VERIFIED))
write('check-stale-rule.json', check('student_pass', 100, VERIFIED, '2027-01-15'))
write('check-passport-warn.json', check('passport', 0, VERIFIED, TODAY, '2028-05-01'))
write('check-passport-ok.json', check('passport', 0, VERIFIED, TODAY, '2029-01-01'))
write('check-insurance-open.json', check('insurance', 60, VERIFIED))
write('check-ikad-urgent.json', check('ikad', 10, VERIFIED))

write('offices.json', SEED_OFFICES)
write('help-tasks.json', SEED_TASKS)
const snapshot = { version: 1, publishedAt: SEED_PUBLISHED_AT, items: SEED_KIT }
write('kit-snapshot.json', snapshot)

const sources = { ruleSetVersion: 1, kitVersion: 1, rules: SEED_RULESET.rules, kit: SEED_KIT, offices: SEED_OFFICES, tasks: SEED_TASKS, faq: SEED_FAQ }
for (const l of LOCALES) write(`search-index.${l}.json`, buildSearchIndex(l, sources))
const pack = buildKnowledgePack(sources)
write('assistant-knowledge.json', pack)
write('assistant-reply.lite.json', matchKnowledge('where is the MJIIT office', pack, 'en'))

write('problem-request.json', {
  type: 'wrong_info', message: 'The fine for 20 days before expiry looks different from what the office told me.',
  page: '/check', locale: 'en', replyRequested: false, quotable: false,
})
write('problem-response.json', { ok: true, id: '2b1c7a9e-3f4d-4c55-9a52-5f1d0a0f6a11' })
write('sync-claim-request.json', {
  schemaVersion: 1,
  items: [{ type: 'student_pass', expiry: '2027-03-15', label: null, updatedAt: '2026-12-01T08:00:00.000Z' }],
})
write('sync-claim-response.json', { changes: [{ index: 0, action: 'created', obligationId: '7d9f3c52-0e1b-4a8d-8f6e-2a4b9c1d5e30' }] })
write('telemetry-events.json', {
  anonId: 'a1b2c3d4-e5f6', telemetryEnabled: true, locale: 'en',
  events: [{ name: 'check_run', props: { type: 'student_pass', band: 'w5_7' } }, { name: 'search', q: 'passport', hits: 3, props: {} }],
})
write('telemetry-error.json', { message: 'Cannot read properties of undefined', route: '/check', release: 'dev' })

write('me.json', {
  profile: {
    id: '3f9d2b6c-8a41-4e7d-9c2f-5d6e8a1b4c70', email: 'student@example.test', locale: 'en',
    campus: 'kl', faculty: 'Engineering', programmeLevel: 'undergraduate', intake: '2026-10',
    shareWithOffice: false, reminderPrefs: { email: true, leadDays: [14, 3] },
    privacyVersion: '2026-12-01', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
  },
  consents: { privacyVersion: '2026-12-01', scopes: ['telemetry', 'assistant'] },
})
write('me-update-request.json', { locale: 'ms', shareWithOffice: true, reminderPrefs: { email: true, leadDays: [14, 7, 3] } })
write('consents-request.json', {
  schemaVersion: 1, privacyVersion: '2026-12-01',
  scopes: [{ scope: 'telemetry', granted: true }, { scope: 'email_reminders', granted: false }],
})
write('consents-response.json', { privacyVersion: '2026-12-01', scopes: ['telemetry'] })

write('admin-overview.json', {
  dailyStats: [{ day: '2026-12-01', signups: 3, visitors: 42, checkRuns: 60, kitOpens: 12, assistant: 8, apiP50Ms: 24, apiP95Ms: 190 }],
  users: 128, openProblems: 4, openErrorGroups: 2,
  lastCron: { at: '2026-12-01T20:00:00.000Z', ok: true },
  versions: { contract: CONTRACT_VERSION, releaseSha: 'dev', ruleSet: 1, kit: 1 },
})
write('admin-health.json', {
  db: { latencyMs: 12, bytes: 57_344_512 },
  largestTables: [{ name: 'events', bytes: 12_582_912 }],
  lastCron: { at: '2026-12-01T20:00:00.000Z', ok: true, ageHours: 4.2 },
  email: { sentToday: 6, budget: 250, bouncedPct: 0 },
  brokenKitLinks: 0,
  versions: { releaseSha: 'dev', ruleSet: 1, kit: 1 },
})
write('admin-users.json', {
  data: [{
    id: '7c1f3a5e-2b8d-4c6a-9e0f-1a2b3c4d5e60', email: 'student@example.test', locale: 'en', campus: 'kl',
    disabled: false, createdAt: '2026-12-01T00:00:00.000Z', lastSeenAt: '2026-12-01T08:30:00.000Z',
    obligationCount: 2, consentScopes: ['telemetry'],
  }],
  nextCursor: null,
})
write('admin-errors.json', [{
  fingerprint: '5a4d3f2b1c0e9a8b7c6d5e4f3a2b1c0d9e8f7a6b',
  source: 'server', route: 'me.update', message: 'Profile not found.', topFrame: null,
  status: 'open', regressed: false, count: 3,
  firstSeen: '2026-12-01T00:00:00.000Z', lastSeen: '2026-12-01T12:00:00.000Z', resolvedAt: null,
}])
write('admin-problems.json', [{
  id: '2b1c7a9e-3f4d-4c55-9a52-5f1d0a0f6a11', type: 'wrong_info',
  message: 'The fine for 20 days before expiry looks different from what the office told me.',
  page: '/check', locale: 'en', email: 'student@example.test', status: 'open', adminNotes: null,
  replyRequested: true, quotable: true, createdAt: '2026-12-01T00:00:00.000Z',
}])
write('admin-settings.json', {
  maintenance: false, accounts_required: false, telemetry_enabled: true, assistant_mode: 'lite',
  email_daily_budget: 250, privacy_version: '2026-12-01', flags: { remindersEnabled: true },
})
write('admin-settings-request.json', {
  schemaVersion: 1,
  settings: {
    maintenance: false, accounts_required: false, telemetry_enabled: true, assistant_mode: 'lite',
    email_daily_budget: 250, privacy_version: '2026-12-01', flags: { remindersEnabled: true },
  },
})
write('admin-error-patch-request.json', { schemaVersion: 1, status: 'resolved' })
write('admin-problem-patch-request.json', { schemaVersion: 1, status: 'replied', adminNotes: 'Replied with the verified fine amount.' })
write('admin-user-patch-request.json', { disabled: true })
write('me-sign-in-request.json', { email: 'student@example.com', locale: 'en' })
write('me-verify-request.json', { email: 'student@example.com', code: '123456' })
write('me-verify-response.json', { ok: true, user: { id: '0b6f5b1e-6f55-4a1e-9d3c-5d2a1f6c7e90', email: 'student@example.com' } })
write('appointments-book-request.json', { appointmentTypeId: 'mjiit-office-visit', slotId: '11111111-1111-4111-8111-111111111111', topic: 'Student pass renewal', summary: 'I want to check which documents to bring.', idempotencyKey: 'bk-7f3a9c2e41d8' })
write('cases-open-request.json', { type: 'enquiry', routeTo: 'utm_staff', category: 'visa', subject: 'Question about the fine', body: 'My pass expired two weeks ago. What happens now?', idempotencyKey: 'cs-5b8e1d0a77c2' })
write('staff-appointment-action-request.json', { action: 'confirm', expectedVersion: 1 })
write('assistant-feedback-request.json', { replyId: 'r_8f2a1c3d5e7b9a01', helpful: false, reason: 'missing', locale: 'en' })

const status: Record<string, string> = {}
for (const c of ERROR_CODES) write(`error-${c}.json`, { error: { code: c, message: `Example ${c} message.`, requestId: 'req_0123456789abcdef', ...(c === 'VALIDATION' ? { details: [{ path: ['message'], message: 'Required' }] } : {}) } })
console.log('examples written:', readdirSync(out).length, status)
