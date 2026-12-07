// Author: Nahid Hasan Rayan (NHR)
// One person: profile summary, 30 days of activity, their requests, roles and the audit trail about them.
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { audit } from '@/lib/server/admin'
import { sql } from '@/lib/server/sql'
import { personDetail } from '@/lib/server/people'

export const GET = route({ name: 'admin.people.one', auth: 'user', rate: { scope: 'admin.people', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => {
    const admin = await requireAdmin(user)
    const id = url.pathname.split('/').pop() ?? ''
    const detail = await personDetail(sql(), id)
    // Opening someone's record is a sensitive view, so it is written to the audit log.
    if (id !== admin.id) await audit(sql(), admin.id, 'person.view', id).catch(() => undefined)
    return json(detail)
  })
