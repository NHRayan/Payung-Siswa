// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { NewPasswordSchema, type NewPasswordBody } from '@/lib/server/passwordSchemas'
import { changePassword } from '@/lib/server/session'

export const POST = route<NewPasswordBody>({ name: 'me.password', auth: 'user', stateChanging: true, body: NewPasswordSchema, maxBytes: 1_024,
  rate: { scope: 'me.password', max: 10, windowSec: 600 } },
  async ({ body }) => { await changePassword(body.password); return { ok: true } })
