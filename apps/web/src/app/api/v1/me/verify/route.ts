// Author: Nahid Hasan Rayan (NHR)
import { VerifyRequestSchema, type VerifyRequest } from '@payung/contract'
import { route } from '@/lib/server/http'
import { verifyCode } from '@/lib/server/session'

export const POST = route<VerifyRequest>({ name: 'me.verify', auth: 'none', stateChanging: true, body: VerifyRequestSchema, maxBytes: 1_024,
  rate: { scope: 'me.verify', max: 20, windowSec: 600 } },
  async ({ body }) => ({ ok: true, user: await verifyCode(body.email, body.code) }))
