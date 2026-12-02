// Author: Nahid Hasan Rayan (NHR)
// Brevo delivery events. The secret is compared as a sha256 digest with
// timingSafeEqual, events older than 5 minutes are refused (replay window),
// and hard bounces or complaints insert a suppression keyed on the hashed email.
import { timingSafeEqual, createHash } from 'node:crypto'
import { env } from '@/lib/server/env'
import { sha256Hex } from '@/lib/server/email'
import { sql } from '@/lib/server/sql'

const REPLAY_WINDOW_MS = 5 * 60_000

function bearerOk(provided: string | null, secret: string): boolean {
  if (!provided || !/^Bearer\s+\S+$/i.test(provided)) return false
  const token = provided.replace(/^Bearer\s+/i, '')
  if (token.length !== secret.length) return false
  const a = createHash('sha256').update(token).digest()
  const b = createHash('sha256').update(secret).digest()
  return timingSafeEqual(a, b)
}

interface BrevoEvent {
  event?: string
  email?: string
  messageId?: string
  date?: string
  reason?: string
}

const DELIVERED = new Set(['delivered', 'opened', 'click'])
const FAILED = new Set(['soft_bounce', 'blocked'])
const SUPPRESS = new Set(['hard_bounce', 'spam', 'invalid_email', 'unsubscribed'])

export async function POST(req: Request): Promise<Response> {
  const secret = env().BREVO_WEBHOOK_SECRET
  if (!secret) return Response.json({ error: { code: 'FORBIDDEN', message: 'Webhook not configured.', requestId: 'brevo' } }, { status: 403 })
  if (!bearerOk(req.headers.get('authorization'), secret)) {
    return Response.json({ error: { code: 'UNAUTHENTICATED', message: 'Not allowed.', requestId: 'brevo' } }, { status: 401 })
  }
  let events: BrevoEvent[]
  try {
    events = (await req.json()) as BrevoEvent[]
  } catch {
    return Response.json({ error: { code: 'VALIDATION', message: 'Body must be JSON.', requestId: 'brevo' } }, { status: 400 })
  }
  if (!Array.isArray(events) || events.length > 100) {
    return Response.json({ error: { code: 'VALIDATION', message: 'Expected an event array.', requestId: 'brevo' } }, { status: 400 })
  }
  const now = Date.now()
  const db = sql()
  let applied = 0
  for (const ev of events) {
    if (!ev.email || !ev.event) continue
    // Replay window: an event stamped older than 5 minutes is refused.
    const at = ev.date ? new Date(ev.date).getTime() : now
    if (!Number.isFinite(at) || Math.abs(now - at) > REPLAY_WINDOW_MS) continue
    const emailHash = sha256Hex(ev.email)
    if (DELIVERED.has(ev.event)) {
      await db`update public.email_outbox set status = 'delivered'
        where provider_id = ${ev.messageId ?? null} or (status = 'sent' and to_email = ${ev.email} and sent_at > now() - interval '1 day')`
      applied++
    } else if (FAILED.has(ev.event)) {
      await db`update public.email_outbox set status = 'failed', error = ${ev.reason ?? ev.event}
        where provider_id = ${ev.messageId ?? null} and status = 'sent'`
      applied++
    } else if (SUPPRESS.has(ev.event)) {
      // Hard bounces and complaints (spam) permanently suppress the hashed address.
      await db`insert into public.email_suppressions (email_hash, reason)
        values (${emailHash}, ${ev.event === 'spam' ? 'complaint' : 'hard_bounce'})
        on conflict (email_hash) do nothing`
      await db`update public.email_outbox set status = 'suppressed' where to_email = ${ev.email} and status in ('queued', 'sent')`
      applied++
    }
  }
  return Response.json({ ok: true, applied }, { status: 200, headers: { 'cache-control': 'no-store' } })
}
