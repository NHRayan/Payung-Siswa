// Author: Nahid Hasan Rayan (NHR)
// One-click unsubscribe. The signed token in the query string is the whole
// authorization: HMAC(user id + scope + expiry) with a 30-day lifetime, compared
// constant-time. A valid click revokes the email_reminders consent and
// suppresses future sends; the response is plain text so it works everywhere.
// GET serves human clicks; POST serves the RFC 8058 one-click flow mailers send.
import { verifyUnsubscribe } from '@/lib/server/email'
import { sha256Hex } from '@/lib/server/email'
import { sql } from '@/lib/server/sql'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const textPage = (message: string, status = 200): Response =>
  new Response(`${message}\n`, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  })

async function unsubscribe(userId: string, token: string): Promise<Response> {
  if (!UUID.test(userId) || !token) return textPage('This unsubscribe link is not valid. Open the app and change reminder settings there.', 400)
  if (!verifyUnsubscribe(userId, 'email_reminders', token, Date.now())) {
    return textPage('This unsubscribe link has expired. Open the app and change reminder settings there.', 410)
  }
  const db = sql()
  const [row] = await db<{ id: string; email: string }[]>`select id, email from public.profiles where id = ${userId}`
  if (!row) return textPage('This unsubscribe link is not valid.', 404)
  // Revoke the consent and suppress the address: both belts, one click.
  await db`
    insert into public.consents (user_id, scope, granted, version)
    values (${userId}, 'email_reminders', false, null)
    on conflict (user_id, scope) do update set granted = false`
  if (row.email) {
    const emailHash = sha256Hex(row.email)
    await db`insert into public.email_suppressions (email_hash, reason) values (${emailHash}, 'complaint') on conflict do nothing`
  }
  return textPage('You are unsubscribed from reminder emails. You will still see your plan in the app.')
}

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url)
  return unsubscribe(url.searchParams.get('u') ?? '', url.searchParams.get('t') ?? '')
}

// RFC 8058: List-Unsubscribe-Post sends a POST with the same query params.
export async function POST(req: Request): Promise<Response> {
  const url = new URL(req.url)
  return unsubscribe(url.searchParams.get('u') ?? '', url.searchParams.get('t') ?? '')
}
