// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { route } from '@/lib/server/http'
import { ApiError } from '@/lib/server/errors'
import { sql } from '@/lib/server/sql'
import { mfaVerify } from '@/lib/server/session'
import { clientOf, record } from '@/lib/server/security'

const Body = z.object({ factorId: z.string().uuid(), code: z.string().regex(/^\d{6}$/) }).strict()

// A wrong authenticator code means someone has the password. Each one is recorded as high severity.
export const POST = route<z.infer<typeof Body>>({ name: 'staff.mfa.verify', auth: 'user', stateChanging: true, body: Body, maxBytes: 512,
  rate: { scope: 'staff.mfa.verify', max: 20, windowSec: 600, by: 'user' } },
  async ({ user, body, req }) => {
    try {
      await mfaVerify(user!.id, body.factorId, body.code)
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'UNAUTHENTICATED' || e.code === 'RATE_LIMITED')) {
        await record(sql(), { kind: 'mfa_failed', severity: 'high', client: clientOf(req), userId: user!.id, email: user!.email ?? null, detail: { reason: e.code } })
      }
      throw e
    }
    return { ok: true }
  })
