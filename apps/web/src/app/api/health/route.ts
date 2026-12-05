// Author: Nahid Hasan Rayan (NHR)
import { sql } from '@/lib/server/sql'
import { mailChannel } from '@/lib/server/mailer'

/** Database reachability plus which mail channel is configured (never the address or credentials). */
export async function GET() {
  let mail: string = 'unknown'
  try { mail = mailChannel() } catch { /* env incomplete */ }
  try {
    await sql()`select 1`
    return Response.json({ ok: true, mail }, { headers: { 'cache-control': 'no-store' } })
  } catch {
    return Response.json({ ok: false, mail }, { status: 503, headers: { 'cache-control': 'no-store' } })
  }
}
