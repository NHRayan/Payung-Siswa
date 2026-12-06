// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { route } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { sql } from '@/lib/server/sql'
import { ackEvents } from '@/lib/server/security'

const Body = z.object({ ids: z.union([z.literal('all'), z.array(z.string().regex(/^\d{1,18}$/)).min(1).max(200)]) }).strict()

export const POST = route<z.infer<typeof Body>>({ name: 'admin.security.ack', auth: 'user', stateChanging: true, body: Body, maxBytes: 8_192,
  rate: { scope: 'admin.security.ack', max: 60, windowSec: 60, by: 'user' } },
  async ({ user, body }) => { const admin = await requireAdmin(user); return ackEvents(sql(), admin.id, body.ids) })
