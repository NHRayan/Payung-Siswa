// Author: Nahid Hasan Rayan (NHR)
import { ErrorGroupPatchSchema, type ErrorGroupPatch } from '@payung/contract'
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { patchErrorGroup } from '@/lib/server/admin'
import { ApiError } from '@/lib/server/errors'
import { sql } from '@/lib/server/sql'

const FINGERPRINT = /^[0-9a-f]{40}$/i

export const PATCH = route<ErrorGroupPatch>({ name: 'admin.errors.patch', auth: 'user', stateChanging: true,
  body: ErrorGroupPatchSchema, maxBytes: 1_024, rate: { scope: 'admin.errors.patch', max: 60, windowSec: 60, by: 'user' } },
  async ({ user, url, body }) => {
    const admin = await requireAdmin(user)
    const fingerprint = decodeURIComponent(url.pathname.split('/').pop()!)
    if (!FINGERPRINT.test(fingerprint)) throw new ApiError('NOT_FOUND', 'Error group not found.')
    await patchErrorGroup(sql(), admin.id, fingerprint, body.status)
    return json({ ok: true })
  })
