// Author: Nahid Hasan Rayan (NHR)
import { sql } from '@/lib/server/sql'

export async function GET() {
  try {
    await sql()`select 1`
    return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } })
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { 'cache-control': 'no-store' } })
  }
}
