// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { route, json } from '@/lib/server/http'
import { requireAdmin, requireRecentTotp } from '@/lib/server/auth'
import { getUserDetail, setUserDisabled, audit } from '@/lib/server/admin'
import { deleteAccount } from '@/lib/server/me'
import { createClient } from '@supabase/supabase-js'
import { env } from '@/lib/server/env'
import { ApiError } from '@/lib/server/errors'
import { sql } from '@/lib/server/sql'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const UserPatchSchema = z.object({ disabled: z.boolean() })

async function removeAuthUser(userId: string): Promise<void> {
  const e = env()
  const client = createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const { error } = await client.auth.admin.deleteUser(userId)
  if (error) throw new Error(error.message)
}

export const GET = route({ name: 'admin.users.detail', auth: 'user', rate: { scope: 'admin.users.detail', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => {
    const admin = await requireAdmin(user)
    const id = url.pathname.split('/').pop()!
    if (!UUID.test(id)) throw new ApiError('NOT_FOUND', 'User not found.')
    return json(await getUserDetail(sql(), admin.id, id))
  })

// Disable/enable is destructive: it needs a TOTP verification no older than 10 minutes.
export const PATCH = route<z.infer<typeof UserPatchSchema>>({ name: 'admin.users.patch', auth: 'user', stateChanging: true,
  body: UserPatchSchema, maxBytes: 1_024, rate: { scope: 'admin.users.patch', max: 30, windowSec: 60, by: 'user' } },
  async ({ user, url, body }) => {
    const admin = await requireAdmin(user)
    requireRecentTotp(admin)
    const id = url.pathname.split('/').pop()!
    if (!UUID.test(id)) throw new ApiError('NOT_FOUND', 'User not found.')
    await setUserDisabled(sql(), admin.id, id, body.disabled)
    return json({ ok: true })
  })

export const DELETE = route({ name: 'admin.users.delete', auth: 'user', stateChanging: true, rate: { scope: 'admin.users.delete', max: 10, windowSec: 3600, by: 'user' } },
  async ({ user, url }) => {
    const admin = await requireAdmin(user)
    requireRecentTotp(admin)
    const id = url.pathname.split('/').pop()!
    if (!UUID.test(id)) throw new ApiError('NOT_FOUND', 'User not found.')
    const e = env()
    await deleteAccount(sql(), id, removeAuthUser, e.RATE_LIMIT_SALT, (action, target) => audit(sql(), admin.id, action, target))
    return json({ ok: true })
  })
