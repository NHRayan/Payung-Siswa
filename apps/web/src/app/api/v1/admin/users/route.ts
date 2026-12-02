// Author: Nahid Hasan Rayan (NHR)
import { AdminUsersQuerySchema } from '@payung/contract'
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { listUsers } from '@/lib/server/admin'
import { ApiError } from '@/lib/server/errors'
import { sql } from '@/lib/server/sql'

export const GET = route({ name: 'admin.users', auth: 'user', rate: { scope: 'admin.users', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => {
    await requireAdmin(user)
    const parsed = AdminUsersQuerySchema.safeParse(Object.fromEntries(url.searchParams))
    if (!parsed.success) throw new ApiError('VALIDATION', 'Bad query.', parsed.error.issues.map((i) => ({ path: i.path, message: i.message })))
    return json(await listUsers(sql(), parsed.data))
  })
