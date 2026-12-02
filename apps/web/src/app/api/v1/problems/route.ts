// Author: Nahid Hasan Rayan (NHR)
import { ProblemRequestSchema, type ProblemRequest } from '@payung/contract'
import { route, sha256 } from '@/lib/server/http'
import { env } from '@/lib/server/env'
import { sql } from '@/lib/server/sql'
import { scrubText } from '@/lib/server/scrub'

export const POST = route<ProblemRequest>({ name: 'problems', auth: 'optional', body: ProblemRequestSchema, stateChanging: true, maxBytes: 8_192,
  rate: { scope: 'problems', max: 5, windowSec: 3600 } }, async ({ body, user }) => {
  if (body.website) return new Response(null, { status: 204 }) // honeypot: pretend it worked
  const keepEmail = (body.replyRequested || body.quotable) && body.email ? body.email : null
  const anon = body.anonId ? sha256(body.anonId + env().RATE_LIMIT_SALT).slice(0, 32) : null
  const db = sql()
  const [row] = await db<{ id: string }[]>`insert into public.problem_reports (user_id, anon_id, email, type, message, page, locale, quotable, reply_requested)
    values (${user?.id ?? null}, ${anon}, ${keepEmail}, ${body.type}, ${scrubText(body.message)}, ${body.page ?? null}, ${body.locale ?? null}, ${body.quotable}, ${body.replyRequested})
    returning id`
  if (body.replyRequested && keepEmail) {
    // Same answer whether or not the address is known to us. The confirmation is sent from the outbox.
    await db`insert into public.email_outbox (user_id, to_email, template, locale, priority) values (${user?.id ?? null}, ${keepEmail}, 'problem_received', ${body.locale ?? 'en'}, 2)`
  }
  return Response.json({ ok: true, id: row!.id }, { status: 201 })
})
