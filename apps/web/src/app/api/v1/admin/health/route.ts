// Author: Nahid Hasan Rayan (NHR)
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { getHealth } from '@/lib/server/admin'
import { sql } from '@/lib/server/sql'

export const GET = route({ name: 'admin.health', auth: 'user', rate: { scope: 'admin.health', max: 60, windowSec: 60, by: 'user' } },
  async ({ user }) => {
    await requireAdmin(user)
    return json(await getHealth(sql()))
  })
