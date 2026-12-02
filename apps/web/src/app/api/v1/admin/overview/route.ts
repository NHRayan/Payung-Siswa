// Author: Nahid Hasan Rayan (NHR)
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { getOverview } from '@/lib/server/admin'
import { sql } from '@/lib/server/sql'

export const GET = route({ name: 'admin.overview', auth: 'user', rate: { scope: 'admin.overview', max: 120, windowSec: 60, by: 'user' } },
  async ({ user }) => {
    const admin = await requireAdmin(user)
    return json(await getOverview(sql()))
  })
