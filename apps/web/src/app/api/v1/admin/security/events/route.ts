// Author: Nahid Hasan Rayan (NHR)
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { sql } from '@/lib/server/sql'
import { events, SecurityQuerySchema } from '@/lib/server/security'

export const GET = route({ name: 'admin.security.events', auth: 'user', rate: { scope: 'admin.security', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => {
    await requireAdmin(user)
    const q = SecurityQuerySchema.parse(Object.fromEntries(url.searchParams))
    return json({ items: await events(sql(), q) })
  })
