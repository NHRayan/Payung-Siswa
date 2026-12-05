// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { SignUpSchema, type SignUpBody } from '@/lib/server/passwordSchemas'
import { signUpWithPassword } from '@/lib/server/session'

export const POST = route<SignUpBody>({ name: 'me.sign-up', auth: 'none', stateChanging: true, body: SignUpSchema, maxBytes: 2_048,
  rate: { scope: 'me.sign-up', max: 10, windowSec: 600 } },
  async ({ body }) => ({ ok: true, ...(await signUpWithPassword(body)) }))
