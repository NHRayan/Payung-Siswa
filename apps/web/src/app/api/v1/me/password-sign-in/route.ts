// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { PasswordSignInSchema, type PasswordSignInBody } from '@/lib/server/passwordSchemas'
import { signInWithPassword } from '@/lib/server/session'

export const POST = route<PasswordSignInBody>({ name: 'me.password-sign-in', auth: 'none', stateChanging: true, body: PasswordSignInSchema, maxBytes: 1_024,
  rate: { scope: 'me.password-sign-in', max: 20, windowSec: 600 } },
  async ({ body }) => { await signInWithPassword(body.email, body.password); return { ok: true } })
