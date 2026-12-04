// Author: Nahid Hasan Rayan (NHR)
import { CaseOpenRequestSchema, type CaseOpenRequest } from '@payung/contract'
import { route, json } from '@/lib/server/http'
import { openCase, listMyCases } from '@/lib/server/cases'

export const GET = route({ name: 'cases.list', auth: 'user', rate: { scope: 'cases.list', max: 60, windowSec: 60, by: 'user' } },
  async ({ user }) => ({ items: await listMyCases(user!.id) }))

export const POST = route<CaseOpenRequest>({ name: 'cases.open', auth: 'user', stateChanging: true, body: CaseOpenRequestSchema, maxBytes: 4_096,
  rate: { scope: 'cases.open', max: 10, windowSec: 3600, by: 'user' } },
  async ({ user, body }) => { const out = await openCase(user!.id, body); return json(out, out.replayed ? 200 : 201) })
