// Author: Nahid Hasan Rayan (NHR)
import { CaseAssignRequestSchema, type CaseAssignRequest } from '@payung/contract'
import { route } from '@/lib/server/http'
import { requireStaff } from '@/lib/server/auth'
import { pathId, staffAssignCase } from '@/lib/server/cases'

export const POST = route<CaseAssignRequest>({ name: 'staff.case.assign', auth: 'user', stateChanging: true, body: CaseAssignRequestSchema, maxBytes: 512,
  rate: { scope: 'staff.case.assign', max: 60, windowSec: 60, by: 'user' } },
  async ({ user, url, body }) => { await requireStaff(user); return staffAssignCase(user!.id, pathId(url, 'cases'), body) })
