// Author: Nahid Hasan Rayan (NHR)
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { listProblems } from '@/lib/server/admin'
import { sql } from '@/lib/server/sql'

const STATUSES = new Set(['open', 'replied', 'resolved', 'spam'])

export const GET = route({ name: 'admin.problems', auth: 'user', rate: { scope: 'admin.problems', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => {
    await requireAdmin(user)
    const status = url.searchParams.get('status')
    if (status !== null && !STATUSES.has(status)) return json({ error: { code: 'VALIDATION', message: 'Bad status filter.', requestId: 'admin.problems' } }, 400)
    return json(await listProblems(sql(), status))
  })
