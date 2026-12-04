// Author: Nahid Hasan Rayan (NHR)
import { SignInRequestSchema, type SignInRequest } from '@payung/contract'
import { route } from '@/lib/server/http'
import { requestSignIn } from '@/lib/server/session'

// 10 per IP per 10 minutes here, plus 3 per address per 10 minutes inside requestSignIn.
export const POST = route<SignInRequest>({ name: 'me.sign-in', auth: 'none', stateChanging: true, body: SignInRequestSchema, maxBytes: 1_024,
  rate: { scope: 'me.sign-in', max: 10, windowSec: 600 } },
  async ({ body }) => { await requestSignIn(body.email); return { ok: true } })
