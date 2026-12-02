// Author: Nahid Hasan Rayan (NHR)
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { listErrorGroups } from '@/lib/server/admin'
import { sql } from '@/lib/server/sql'

const STATUSES = new Set(['open', 'resolved', 'ignored', 'all'])

export const GET = route({ name: 'admin.errors', auth: 'user', rate: { scope: 'admin.errors', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => {
    await requireAdmin(user)
    const status = url.searchParams.get('status') ?? 'open'
    if (!STATUSES.has(status)) return json({ error: { code: 'VALIDATION', message: 'Bad status filter.', requestId: 'admin.errors' } }, 400)
    return json(await listErrorGroups(sql(), status as 'open' | 'resolved' | 'ignored' | 'all'))
  })
