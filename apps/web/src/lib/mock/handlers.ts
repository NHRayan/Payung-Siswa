// Author: Nahid Hasan Rayan (NHR)
// MSW handlers fed from the seed so the frontend is never blocked on the backend.
import { http, HttpResponse } from 'msw'
import { checkObligation } from '@payung/engine'
import { ProblemRequestSchema } from '@payung/contract'
import { ruleset, offices, tasks, kit, faq, config, knowledgePack } from './seed'
import { buildSearchIndex } from '@payung/engine/search'

export const handlers = [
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
