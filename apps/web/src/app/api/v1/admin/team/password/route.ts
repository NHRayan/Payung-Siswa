// Author: Nahid Hasan Rayan (NHR)
// Admin sets a temporary password for a student or staff member who forgot theirs. Audited.
import { createClient } from '@supabase/supabase-js'
import { route } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { env } from '@/lib/server/env'
import { resetPassword, ResetPasswordSchema, type ResetPasswordRequest } from '@/lib/server/workspace'

export const POST = route<ResetPasswordRequest>({ name: 'admin.team.password', auth: 'user', stateChanging: true, body: ResetPasswordSchema, maxBytes: 1_024,
  rate: { scope: 'admin.team.password', max: 10, windowSec: 600, by: 'user' } },
  async ({ user, body }) => {
    const admin = await requireAdmin(user)
    const e = env()
    const auth = createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin
    const result = await resetPassword(admin.id, body, (id, attrs) => auth.updateUserById(id, attrs))
    return new Response(JSON.stringify(result), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
  })
