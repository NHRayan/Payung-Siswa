// Author: Nahid Hasan Rayan (NHR)
import { StaffMessageRequestSchema, type StaffMessageRequest } from '@payung/contract'
import { route, json } from '@/lib/server/http'
import { requireStaff } from '@/lib/server/auth'
import { pathId, staffAddMessage } from '@/lib/server/cases'

export const POST = route<StaffMessageRequest>({ name: 'staff.case.message', auth: 'user', stateChanging: true, body: StaffMessageRequestSchema, maxBytes: 4_096,
  rate: { scope: 'staff.case.message', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url, body }) => { await requireStaff(user); return json(await staffAddMessage(user!.id, pathId(url, 'cases'), body), 201) })
