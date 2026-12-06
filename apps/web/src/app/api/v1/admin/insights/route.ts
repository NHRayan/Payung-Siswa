// Author: Nahid Hasan Rayan (NHR)
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { getInsights } from '@/lib/server/insights'
import { sql } from '@/lib/server/sql'

export const GET = route({ name: 'admin.insights', auth: 'user', rate: { scope: 'admin.insights', max: 60, windowSec: 60, by: 'user' } },
  async ({ user }) => { await requireAdmin(user); return json(await getInsights(sql())) })
