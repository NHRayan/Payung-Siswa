// Author: Nahid Hasan Rayan (NHR)
import { AdminProblemPatchSchema, type AdminProblemPatch } from '@payung/contract'
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { patchProblem } from '@/lib/server/admin'
import { ApiError } from '@/lib/server/errors'
import { sql } from '@/lib/server/sql'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const PATCH = route<AdminProblemPatch>({ name: 'admin.problems.patch', auth: 'user', stateChanging: true,
  body: AdminProblemPatchSchema, maxBytes: 4_096, rate: { scope: 'admin.problems.patch', max: 60, windowSec: 60, by: 'user' } },
  async ({ user, url, body }) => {
    const admin = await requireAdmin(user)
    const id = url.pathname.split('/').pop()!
    if (!UUID.test(id)) throw new ApiError('NOT_FOUND', 'Problem not found.')
    await patchProblem(sql(), admin.id, id, { status: body.status, adminNotes: body.adminNotes })
    return json({ ok: true })
  })
