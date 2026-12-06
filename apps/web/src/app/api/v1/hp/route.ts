// Author: Nahid Hasan Rayan (NHR)
// Honeypot. The proxy sends scanner paths (/wp-admin, /.env, /phpmyadmin…) here. The probe is
// recorded with the address, place and tool, three probes in an hour block the address for a day,
// and the answer is a plain 404 so the scanner learns nothing.
import { sql } from '@/lib/server/sql'
import { clientOf, honeypotHit } from '@/lib/server/security'

async function handle(req: Request) {
  const path = (req.headers.get('x-payung-probe') ?? new URL(req.url).searchParams.get('p') ?? '').slice(0, 200)
  await honeypotHit(sql(), path || '/unknown', clientOf(req)).catch(() => undefined)
  return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } })
}

export const GET = handle
export const POST = handle
export const PUT = handle
export const HEAD = handle
