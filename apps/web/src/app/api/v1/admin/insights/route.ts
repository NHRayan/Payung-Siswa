// Author: Nahid Hasan Rayan (NHR)
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { getInsights } from '@/lib/server/insights'
import { activitySummary } from '@/lib/server/people'
import { sql } from '@/lib/server/sql'

export const GET = route({ name: 'admin.insights', auth: 'user', rate: { scope: 'admin.insights', max: 60, windowSec: 60, by: 'user' } },
  async ({ user }) => {
    await requireAdmin(user)
    const db = sql()
    const [insights, activity] = await Promise.all([getInsights(db), activitySummary(db).catch(() => null)])
    return json({ ...insights, activity })
  })
