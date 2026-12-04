// Author: Nahid Hasan Rayan (NHR)
import { CaseTransitionRequestSchema, type CaseTransitionRequest } from '@payung/contract'
import { route } from '@/lib/server/http'
import { requireStaff } from '@/lib/server/auth'
import { pathId, staffTransitionCase } from '@/lib/server/cases'

export const POST = route<CaseTransitionRequest>({ name: 'staff.case.transition', auth: 'user', stateChanging: true, body: CaseTransitionRequestSchema, maxBytes: 1_024,
  rate: { scope: 'staff.case.transition', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url, body }) => { await requireStaff(user); return staffTransitionCase(user!.id, pathId(url, 'cases'), body) })
