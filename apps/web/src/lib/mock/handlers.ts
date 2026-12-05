// Author: Nahid Hasan Rayan (NHR)
// MSW handlers fed from the seed so the frontend is never blocked on the backend.
import { http, HttpResponse } from 'msw'
import { checkObligation } from '@payung/engine'
import { ProblemRequestSchema } from '@payung/contract'
import { ruleset, offices, tasks, kit, faq, config, knowledgePack } from './seed'
import { buildSearchIndex } from '@payung/engine/search'

// In-memory requests for local preview only. Cleared on reload.
type MockCase = { id: string; ref: string; type: string; subject: string; status: string; createdAt: string; updatedAt: string; category: string | null; body: string; messages: { id: string; senderRole: string; body: string; at: string }[] }
const mockCases: MockCase[] = []
const mockRef = () => `PS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
const mockTypes = [
  { id: 'mjiit-office-visit', destinationRole: 'utm_staff', officeId: 'utm-international', title: 'UTM International visit', durationMin: 15 },
  { id: 'iss-guidance-chat', destinationRole: 'iss', officeId: null, title: 'International Student Society chat', durationMin: 20 },
]

export const handlers = [
  http.get('/api/v1/cases', () => HttpResponse.json({ items: mockCases.map(({ body: _b, messages: _m, category: _c, ...c }) => c) })),
  http.post('/api/v1/cases', async ({ request }) => {
    const b = (await request.json()) as { type: string; category?: string; subject: string; body: string }
    const at = new Date().toISOString()
    const c: MockCase = { id: crypto.randomUUID(), ref: mockRef(), type: b.type, subject: b.subject, status: 'open', createdAt: at, updatedAt: at, category: b.category ?? null, body: b.body, messages: [{ id: crypto.randomUUID(), senderRole: 'student', body: b.body, at }] }
    mockCases.unshift(c)
    return HttpResponse.json({ caseId: c.id, ref: c.ref }, { status: 201 })
  }),
  http.get('/api/v1/cases/:id', ({ params }) => {
    const c = mockCases.find((x) => x.id === params.id)
    if (!c) return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Not found' } }, { status: 404 })
    return HttpResponse.json({ ...c, version: 1, closedAt: null, events: [{ eventType: 'opened', from: null, to: 'open', reason: null, actorRole: 'student', at: c.createdAt }] })
  }),
  http.post('/api/v1/cases/:id/messages', async ({ params, request }) => {
    const c = mockCases.find((x) => x.id === params.id)
    const { body } = (await request.json()) as { body: string }
    const m = { id: crypto.randomUUID(), senderRole: 'student', body, at: new Date().toISOString() }
    c?.messages.push(m)
    return HttpResponse.json({ id: m.id }, { status: 201 })
  }),
  http.get('/api/v1/appointments', () => HttpResponse.json({ items: [] })),
  http.get('/api/v1/appointment-types', () => HttpResponse.json({ items: mockTypes })),
  http.get('/api/v1/appointment-types/:id/slots', () => HttpResponse.json({ items: [] })),
  // Local preview of the account flow: any address, code 123456.
  http.post('/api/v1/me/sign-in', () => HttpResponse.json({ ok: true })),
  http.post('/api/v1/me/verify', async ({ request }) => {
    const body = (await request.json()) as { code?: string }
    return body.code === '123456' ? HttpResponse.json({ ok: true }) : HttpResponse.json({ error: { code: 'invalid_code' } }, { status: 400 })
  }),
  http.post('/api/v1/me/roadmap-summary', () => HttpResponse.json({ ok: true, queued: true }, { status: 202 })),
  http.post('/api/v1/consents', () => HttpResponse.json({ ok: true })),
  http.get('/api/v1/config', () => HttpResponse.json(config)),

  http.get('/api/v1/rules/current', () => HttpResponse.json(ruleset)),

  http.get('/api/v1/kit', () => HttpResponse.json(kit)),

  http.get('/api/v1/offices', () => HttpResponse.json(offices)),

  http.get('/api/v1/help/tasks', () => HttpResponse.json(tasks)),

  http.get('/api/v1/assistant/knowledge', () => HttpResponse.json(knowledgePack)),

  http.get('/api/v1/search-index', ({ request }) => {
    const locale = new URL(request.url).searchParams.get('locale') ?? 'en'
    return HttpResponse.json(buildSearchIndex(locale as 'en', knowledgePack))
  }),

  http.post('/api/v1/problems', async ({ request }) => {
    const body = await request.json()
    const parsed = ProblemRequestSchema.safeParse(body)
    if (!parsed.success) {
      return HttpResponse.json({ error: { code: 'VALIDATION', message: 'invalid', requestId: 'msw' } }, { status: 400 })
    }
    if (parsed.data.website) {
      // Honeypot filled — accept silently, store nothing.
      return HttpResponse.json({ ok: true, id: 'msw-hp' })
    }
    return HttpResponse.json({ ok: true, id: 'msw-1' })
  }),

  http.post('/api/v1/telemetry/events', () => HttpResponse.json({ ok: true })),

  http.post('/api/v1/telemetry/errors', () => HttpResponse.json({ ok: true })),
]
