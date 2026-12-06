// Author: Nahid Hasan Rayan (NHR)
// Everyone with a Payung account: role, last active, how often, what they saved and asked for.
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { sql } from '@/lib/server/sql'
import { listPeople, PeopleQuerySchema } from '@/lib/server/people'

export const GET = route({ name: 'admin.people', auth: 'user', rate: { scope: 'admin.people', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => {
    await requireAdmin(user)
    const q = PeopleQuerySchema.parse(Object.fromEntries(url.searchParams))
    return json(await listPeople(sql(), q))
  })
