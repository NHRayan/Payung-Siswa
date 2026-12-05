// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { ResetSchema, type ResetBody } from '@/lib/server/passwordSchemas'
import { requestPasswordReset } from '@/lib/server/session'

export const POST = route<ResetBody>({ name: 'me.password-reset', auth: 'none', stateChanging: true, body: ResetSchema, maxBytes: 1_024,
  rate: { scope: 'me.password-reset', max: 10, windowSec: 3600 } },
  async ({ body }) => { await requestPasswordReset(body.email); return { ok: true } })
