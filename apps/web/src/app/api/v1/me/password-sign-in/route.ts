// Author: Nahid Hasan Rayan (NHR)
// Password sign-in with active defence: a locked account is refused before the password is checked,
// every wrong password is recorded (staff accounts as high severity), an address guessing across
// many accounts is blocked for a day, and a good sign-in reports how many failures happened since
// the owner was last here, so they can react.
import { route } from '@/lib/server/http'
import { ApiError } from '@/lib/server/errors'
import { sql } from '@/lib/server/sql'
import { PasswordSignInSchema, type PasswordSignInBody } from '@/lib/server/passwordSchemas'
import { signInWithPassword } from '@/lib/server/session'
import { clientOf, loginFailed, loginPrecheck, loginSucceeded } from '@/lib/server/security'

export const POST = route<PasswordSignInBody>({ name: 'me.password-sign-in', auth: 'none', stateChanging: true, body: PasswordSignInSchema, maxBytes: 1_024,
  rate: { scope: 'me.password-sign-in', max: 20, windowSec: 600 } },
  async ({ body, req }) => {
    const db = sql()
    const client = clientOf(req)
    const pre = await loginPrecheck(db, body.email, client)
    if (pre.locked) throw new ApiError('RATE_LIMITED', `Too many wrong passwords for this account. It is locked for ${pre.minutesLeft} minute${pre.minutesLeft === 1 ? '' : 's'}. If you forgot your password, use Forgot password.`, undefined, { 'retry-after': String(pre.minutesLeft * 60) })
    let user: { id: string; email: string }
    try {
      user = await signInWithPassword(body.email, body.password)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'UNAUTHENTICATED') await loginFailed(db, body.email, client)
      throw e
    }
    const { failedSince } = await loginSucceeded(db, user, client)
    return { ok: true, failedSince }
  })
