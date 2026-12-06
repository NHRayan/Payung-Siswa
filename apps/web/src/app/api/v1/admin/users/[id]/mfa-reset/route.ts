// Author: Nahid Hasan Rayan (NHR)
// Removes a staff member's authenticator so they can enrol a new phone at the next sign-in.
// Destructive: needs an authenticator check from the last 10 minutes, and it is audited.
import { createClient } from '@supabase/supabase-js'
import { route, json } from '@/lib/server/http'
import { requireAdmin, requireRecentTotp } from '@/lib/server/auth'
import { audit } from '@/lib/server/admin'
import { env } from '@/lib/server/env'
import { ApiError } from '@/lib/server/errors'
import { sql } from '@/lib/server/sql'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const POST = route({ name: 'admin.users.mfa-reset', auth: 'user', stateChanging: true, maxBytes: 256,
  rate: { scope: 'admin.users.mfa-reset', max: 10, windowSec: 600, by: 'user' } },
  async ({ user, url }) => {
    const admin = await requireAdmin(user)
    requireRecentTotp(admin)
    const id = url.pathname.split('/').at(-2) ?? ''
    if (!UUID.test(id)) throw new ApiError('NOT_FOUND', 'User not found.')
    if (id === admin.id) throw new ApiError('CONFLICT', 'You cannot reset your own authenticator here.')
    const e = env()
    const mfa = createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin.mfa
    const { data, error } = await mfa.listFactors({ userId: id })
    if (error) throw new ApiError('INTERNAL', 'Could not read the authenticator.')
    let removed = 0
    for (const f of data?.factors ?? []) {
      const r = await mfa.deleteFactor({ id: f.id, userId: id })
      if (!r.error) removed++
    }
    await audit(sql(), admin.id, 'mfa.reset', id, { removed })
    return json({ removed })
  })
