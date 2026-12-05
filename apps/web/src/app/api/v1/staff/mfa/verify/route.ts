// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { route } from '@/lib/server/http'
import { mfaVerify } from '@/lib/server/session'

const Body = z.object({ factorId: z.string().uuid(), code: z.string().regex(/^\d{6}$/) }).strict()

export const POST = route<z.infer<typeof Body>>({ name: 'staff.mfa.verify', auth: 'user', stateChanging: true, body: Body, maxBytes: 512,
  rate: { scope: 'staff.mfa.verify', max: 20, windowSec: 600, by: 'user' } },
  async ({ user, body }) => { await mfaVerify(user!.id, body.factorId, body.code); return { ok: true } })
