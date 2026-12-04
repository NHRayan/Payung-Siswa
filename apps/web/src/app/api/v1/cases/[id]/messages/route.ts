// Author: Nahid Hasan Rayan (NHR)
import { CaseMessageRequestSchema, type CaseMessageRequest } from '@payung/contract'
import { route, json } from '@/lib/server/http'
import { pathId, addStudentMessage } from '@/lib/server/cases'

export const POST = route<CaseMessageRequest>({ name: 'cases.message', auth: 'user', stateChanging: true, body: CaseMessageRequestSchema, maxBytes: 4_096,
  rate: { scope: 'cases.message', max: 30, windowSec: 3600, by: 'user' } },
  async ({ user, url, body }) => json(await addStudentMessage(user!.id, pathId(url, 'cases'), body), 201))
