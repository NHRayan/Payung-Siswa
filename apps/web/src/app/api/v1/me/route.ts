// Author: Nahid Hasan Rayan (NHR)
import { createClient } from '@supabase/supabase-js'
import { MeUpdateSchema, type MeUpdate } from '@payung/contract'
import { route } from '@/lib/server/http'
import { getAccount, updateProfile } from '@/lib/server/account'
import { deleteAccount } from '@/lib/server/me'
import { env } from '@/lib/server/env'
import { sql, type Sql } from '@/lib/server/sql'

async function removeAuthUser(userId: string): Promise<void> {
  const e = env()
  const client = createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const { error } = await client.auth.admin.deleteUser(userId)
  if (error) throw new Error(error.message)
}

async function writeAudit(db: Sql, userId: string, action: string, target: string): Promise<void> {
  await db`select private.write_audit(${userId}, ${action}, ${target}, '{}'::jsonb)`
}

export const GET = route({ name: 'me', auth: 'user', rate: { scope: 'me', max: 60, windowSec: 60, by: 'user' } },
  async ({ user }) => getAccount(sql(), user!.id))

export const PUT = route<MeUpdate>({ name: 'me.update', auth: 'user', stateChanging: true, body: MeUpdateSchema, maxBytes: 4_096,
  rate: { scope: 'me.update', max: 20, windowSec: 60, by: 'user' } },
  async ({ user, body }) => updateProfile(sql(), user!.id, body))

export const DELETE = route({
  name: 'me.delete',
  auth: 'user',
  stateChanging: true,
  rate: { scope: 'me.delete', max: 3, windowSec: 3600, by: 'user' },
}, async ({ user }) => {
  const e = env()
  await deleteAccount(sql(), user!.id, removeAuthUser, e.RATE_LIMIT_SALT, (action, target) => writeAudit(sql(), user!.id, action, target))
  return Response.json({ ok: true }, { status: 200, headers: { 'cache-control': 'no-store' } })
})
