// Author: Nahid Hasan Rayan (NHR)
import { createClient } from '@supabase/supabase-js'
import { route } from '@/lib/server/http'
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
