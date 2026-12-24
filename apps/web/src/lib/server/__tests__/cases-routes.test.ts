// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'

const STUDENT = '0b6f5b1e-6f55-4a1e-9d3c-5d2a1f6c7e90'
const CASE = '7c1f3a5e-2b8d-4c6a-9e0f-1a2b3c4d5e60'
const APPT = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d'
const SLOT = '11111111-1111-4111-8111-111111111111'

const state = {
  user: { id: STUDENT, email: 's@example.test', aal: 'aal1', amr: [] } as null | { id: string; email: string; aal: string; amr: unknown[] },
  staffRoles: [] as string[],
  dbError: null as null | { code: string; message: string },
  rows: [] as unknown[],
  calls: [] as Array<{ text: string; values: unknown[] }>,
}

vi.mock('next/server', () => ({ after: (fn: () => unknown) => { void Promise.resolve().then(fn).catch(() => {}) } }))
vi.mock('@/lib/server/env', () => ({ env: () => ({
  CRON_SECRET: 'a'.repeat(32), RATE_LIMIT_SALT: 'rate-salt-rate-salt', SUPABASE_URL: 'https://sup.example', SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service', SITE_URL: 'https://payung.example', ALLOWED_ORIGINS: 'https://payung.example',
}) }))
vi.mock('@/lib/server/settings', () => ({ getSettings: async () => ({ maintenance: false }) }))
vi.mock('@/lib/server/auth', async () => {
  const { ApiError } = await import('@/lib/server/errors')
  return {
    getUser: async () => state.user,
    requireStaff: async (u: typeof state.user) => {
      if (!u) throw new ApiError('UNAUTHENTICATED', 'Sign in required.')
      if (state.staffRoles.length === 0) throw new ApiError('FORBIDDEN', 'Not allowed.')
      if (u.aal !== 'aal2') throw new ApiError('MFA_REQUIRED', 'A second factor is required.')
      return { user: u, isAdmin: false, roles: [] }
    },
  }
})
vi.mock('@/lib/server/sql', () => ({ sql: () => stubDb }))

const stubDb = Object.assign(
  async function db(strings: TemplateStringsArray, ...values: unknown[]) {
    const text = strings.join('$?')
    state.calls.push({ text, values })
    if (text.includes('rate_limit_check')) return [{ ok: true }]
    if (state.dbError && !text.includes('rate_limit_check')) throw Object.assign(new Error(state.dbError.message), { code: state.dbError.code })
    if (text.includes('private.book_appointment')) return [{ out_appointment_id: APPT, out_case_id: CASE, out_public_ref: 'PS-AAAAA-BBBBB', out_status: 'requested', out_replayed: false }]
    if (text.includes('private.open_case')) return [{ out_case_id: CASE, out_public_ref: 'PS-AAAAA-BBBBB', out_replayed: false }]
    if (text.includes('private.transition_appointment')) return [{ out_status: 'confirmed', out_version: 2 }]
    if (text.includes('private.transition_case') || text.includes('private.assign_case')) return [{ v: 2 }]
    if (text.includes('private.add_case_message')) return [{ id: APPT }]
    return state.rows
  },
  { json: (v: unknown) => v },
)

import { POST as bookPOST } from '../../../app/api/v1/appointments/route'
import { POST as cancelPOST } from '../../../app/api/v1/appointments/[id]/cancel/route'
import { POST as casePOST } from '../../../app/api/v1/cases/route'
import { GET as caseGET } from '../../../app/api/v1/cases/[id]/route'
import { POST as msgPOST } from '../../../app/api/v1/cases/[id]/messages/route'
import { GET as queueGET } from '../../../app/api/v1/staff/queue/route'
import { POST as transitionPOST } from '../../../app/api/v1/staff/cases/[id]/transition/route'
import { POST as assignPOST } from '../../../app/api/v1/staff/cases/[id]/assign/route'
import { POST as actionPOST } from '../../../app/api/v1/staff/appointments/[id]/action/route'
import { pathId, mapDbError, decodeCursor } from '../cases'

const H = { origin: 'https://payung.example', 'content-type': 'application/json' }
const post = (path: string, body: unknown, headers: Record<string, string> = H) =>
  new Request(`https://payung.example${path}`, { method: 'POST', headers, body: JSON.stringify(body) })
const get = (path: string) => new Request(`https://payung.example${path}`)
const book = { appointmentTypeId: 'mjiit-office-visit', slotId: SLOT, topic: 'Student pass', idempotencyKey: 'bk-0123456789' }
const asStaff = (aal = 'aal2') => { state.staffRoles = ['utm_staff']; state.user = { id: 'staff-1', email: 'st@example.test', aal, amr: [] } }

beforeEach(() => { state.user = { id: STUDENT, email: 's@example.test', aal: 'aal1', amr: [] }; state.staffRoles = []; state.dbError = null; state.rows = []; state.calls = [] })

describe('pathId and mapDbError', () => {
  it('reads a UUID after a segment and hides anything else behind 404', () => {
    expect(pathId(new URL(`https://x.test/api/v1/cases/${CASE}/messages`), 'cases')).toBe(CASE)
    expect(() => pathId(new URL('https://x.test/api/v1/cases/not-a-uuid'), 'cases')).toThrow('Not found.')
  })
  it('maps SQL raises to API errors and rethrows unknown ones', () => {
    const e = (message: string) => Object.assign(new Error(message), { code: 'P0001' })
    expect(() => mapDbError(e('SLOT_FULL'))).toThrowError(expect.objectContaining({ code: 'CONFLICT' }))
    expect(() => mapDbError(e('TOO_MANY_ACTIVE'))).toThrowError(expect.objectContaining({ code: 'RATE_LIMITED' }))
    expect(() => mapDbError(e('FORBIDDEN'))).toThrowError(expect.objectContaining({ code: 'FORBIDDEN' }))
    expect(() => mapDbError(e('FORBIDDEN'), true)).toThrowError(expect.objectContaining({ code: 'NOT_FOUND' }))
    expect(() => mapDbError(e('SOMETHING_ELSE'))).toThrow('SOMETHING_ELSE')
    expect(() => mapDbError(Object.assign(new Error('dup'), { code: '23505' }))).toThrowError(expect.objectContaining({ code: 'CONFLICT' }))
  })
  it('rejects a malformed cursor', () => {
    expect(() => decodeCursor('bm9wZQ')).toThrowError(expect.objectContaining({ code: 'VALIDATION' }))
    expect(decodeCursor(null)).toBeNull()
  })
})

describe('student appointments', () => {
  it('books as the signed-in student, never as a user named in the body', async () => {
    const res = await bookPOST(post('/api/v1/appointments', book))
    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({ appointmentId: APPT, ref: 'PS-AAAAA-BBBBB', status: 'requested', replayed: false })
    const call = state.calls.find((c) => c.text.includes('private.book_appointment'))!
    expect(call.values[0]).toBe(STUDENT)
  })
  it('rejects unknown keys, a bad slot id and a missing idempotency key', async () => {
    expect((await bookPOST(post('/api/v1/appointments', { ...book, studentId: 'x' }))).status).toBe(400)
    expect((await bookPOST(post('/api/v1/appointments', { ...book, slotId: 'nope' }))).status).toBe(400)
    const { idempotencyKey: _k, ...noKey } = book
    expect((await bookPOST(post('/api/v1/appointments', noKey))).status).toBe(400)
  })
  it('refuses UTM International visits while office visits are switched off', async () => {
    state.rows = [{ role: 'utm_staff' }]
    const res = await bookPOST(post('/api/v1/appointments', book))
    expect(res.status).toBe(403)
    expect(state.calls.some((c) => c.text.includes('private.book_appointment'))).toBe(false)
  })
  it('answers 409 with a reason when the slot was just taken', async () => {
    state.dbError = { code: 'P0001', message: 'SLOT_FULL' }
    const res = await bookPOST(post('/api/v1/appointments', book))
    expect(res.status).toBe(409)
    expect((await res.json()).error).toMatchObject({ code: 'CONFLICT', details: { reason: 'SLOT_FULL' } })
  })
  it('requires sign-in and an allowed origin', async () => {
    state.user = null
    expect((await bookPOST(post('/api/v1/appointments', book))).status).toBe(401)
    state.user = { id: STUDENT, email: 's@example.test', aal: 'aal1', amr: [] }
    expect((await bookPOST(post('/api/v1/appointments', book, { origin: 'https://evil.example', 'content-type': 'application/json' }))).status).toBe(403)
  })
  it('cancels through the same SQL function with the student as actor', async () => {
    const res = await cancelPOST(post(`/api/v1/appointments/${APPT}/cancel`, { expectedVersion: 1 }))
    expect(res.status).toBe(200)
    const call = state.calls.find((c) => c.text.includes('private.transition_appointment'))!
    expect(call.values.slice(0, 4)).toEqual([STUDENT, APPT, 'cancel', 1])
  })
})

describe('student cases', () => {
  const open = { type: 'complaint', subject: 'Delay', body: 'I waited three weeks.', idempotencyKey: 'cs-0123456789' }
  it('opens a complaint owned by UTM staff even if the student asks for ISS', async () => {
    const res = await casePOST(post('/api/v1/cases', { ...open, routeTo: 'iss' }))
    expect(res.status).toBe(201)
    const call = state.calls.find((c) => c.text.includes('private.open_case'))!
    expect(call.values).toContain('utm_staff')
    expect(call.values).not.toContain('iss')
  })
  it('lets an enquiry go to ISS when the student chooses it', async () => {
    await casePOST(post('/api/v1/cases', { ...open, type: 'enquiry', routeTo: 'iss' }))
    expect(state.calls.find((c) => c.text.includes('private.open_case'))!.values).toContain('iss')
  })
  it('does not let a student open an AI escalation or referral directly', async () => {
    expect((await casePOST(post('/api/v1/cases', { ...open, type: 'ai_escalation' }))).status).toBe(400)
    expect((await casePOST(post('/api/v1/cases', { ...open, type: 'referral' }))).status).toBe(400)
  })
  it('returns 404 for a malformed id and for a case that is not theirs', async () => {
    expect((await caseGET(get('/api/v1/cases/not-a-uuid'))).status).toBe(404)
    state.rows = []
    expect((await caseGET(get(`/api/v1/cases/${CASE}`))).status).toBe(404)
    const q = state.calls.find((c) => c.text.includes('from public.cases where id'))!
    expect(q.values).toEqual([CASE, STUDENT])
  })
  it('hides a forbidden message write behind 404', async () => {
    state.dbError = { code: 'P0001', message: 'FORBIDDEN' }
    expect((await msgPOST(post(`/api/v1/cases/${CASE}/messages`, { body: 'hello' }))).status).toBe(404)
  })
})

describe('staff routes', () => {
  it('refuses a plain student', async () => {
    expect((await queueGET(get('/api/v1/staff/queue'))).status).toBe(403)
    expect((await actionPOST(post(`/api/v1/staff/appointments/${APPT}/action`, { action: 'confirm', expectedVersion: 1 }))).status).toBe(403)
    expect(state.calls.some((c) => c.text.includes('private.transition_appointment'))).toBe(false)
  })
  it('requires a second factor even for active staff', async () => {
    asStaff('aal1')
    const res = await queueGET(get('/api/v1/staff/queue'))
    expect(res.status).toBe(403)
    expect((await res.json()).error.code).toBe('MFA_REQUIRED')
  })
  it('passes the actor to the queue query and rejects unknown statuses', async () => {
    asStaff()
    expect((await queueGET(get('/api/v1/staff/queue?status=bogus'))).status).toBe(400)
    const res = await queueGET(get('/api/v1/staff/queue?status=open'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ items: [], nextCursor: null })
    expect(state.calls.find((c) => c.text.includes('private.case_actor'))!.values[0]).toBe('staff-1')
  })
  it('maps version conflicts and scope errors from SQL', async () => {
    asStaff()
    state.dbError = { code: 'P0001', message: 'VERSION_CONFLICT' }
    expect((await transitionPOST(post(`/api/v1/staff/cases/${CASE}/transition`, { to: 'closed', expectedVersion: 1 }))).status).toBe(409)
    state.dbError = { code: 'P0001', message: 'ASSIGNEE_OUT_OF_SCOPE' }
    expect((await assignPOST(post(`/api/v1/staff/cases/${CASE}/assign`, { assigneeId: STUDENT, expectedVersion: 1 }))).status).toBe(400)
    state.dbError = { code: 'P0001', message: 'FORBIDDEN' }
    expect((await actionPOST(post(`/api/v1/staff/appointments/${APPT}/action`, { action: 'confirm', expectedVersion: 1 }))).status).toBe(403)
  })
  it('confirms with the staff member as actor and rejects unknown actions and keys', async () => {
    asStaff()
    const ok = await actionPOST(post(`/api/v1/staff/appointments/${APPT}/action`, { action: 'confirm', expectedVersion: 1 }))
    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({ status: 'confirmed', version: 2 })
    expect(state.calls.find((c) => c.text.includes('private.transition_appointment'))!.values.slice(0, 4)).toEqual(['staff-1', APPT, 'confirm', 1])
    expect((await actionPOST(post(`/api/v1/staff/appointments/${APPT}/action`, { action: 'explode', expectedVersion: 1 }))).status).toBe(400)
    expect((await actionPOST(post(`/api/v1/staff/appointments/${APPT}/action`, { action: 'confirm', expectedVersion: 1, actorId: 'x' }))).status).toBe(400)
  })
})
