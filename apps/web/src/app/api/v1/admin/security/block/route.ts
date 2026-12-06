// Author: Nahid Hasan Rayan (NHR)
// Block or unblock an address. Blocked addresses get a 403 from every API route.
import { z } from 'zod'
import { route, clientIp } from '@/lib/server/http'
import { ApiError } from '@/lib/server/errors'
import { requireAdmin } from '@/lib/server/auth'
import { sql } from '@/lib/server/sql'
import { adminBlock, adminUnblock, BlockSchema } from '@/lib/server/security'

export const POST = route<z.infer<typeof BlockSchema>>({ name: 'admin.security.block', auth: 'user', stateChanging: true, body: BlockSchema, maxBytes: 1_024,
  rate: { scope: 'admin.security.block', max: 30, windowSec: 600, by: 'user' } },
  async ({ user, body, req }) => {
    const admin = await requireAdmin(user)
    if (body.ip === clientIp(req)) throw new ApiError('VALIDATION', 'That is your own address. Blocking it would lock you out.')
    await adminBlock(sql(), admin.id, body, clientIp(req))
    return { ok: true }
  })

const Unblock = z.object({ ip: z.string().trim().min(3).max(64) }).strict()
export const DELETE = route<z.infer<typeof Unblock>>({ name: 'admin.security.unblock', auth: 'user', stateChanging: true, body: Unblock, maxBytes: 512,
  rate: { scope: 'admin.security.block', max: 30, windowSec: 600, by: 'user' } },
  async ({ user, body }) => { const admin = await requireAdmin(user); await adminUnblock(sql(), admin.id, body.ip); return { ok: true } })
