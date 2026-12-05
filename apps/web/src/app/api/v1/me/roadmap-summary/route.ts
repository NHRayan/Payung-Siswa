// Author: Nahid Hasan Rayan (NHR)
// Queues the renewal roadmap summary for the signed-in student and sends it right away.
// Only the expiry and first name travel in the payload; the dates are recomputed at send time.
import { after } from 'next/server'
import { RoadmapSummaryRequestSchema, type RoadmapSummaryRequest } from '@payung/contract'
import { route } from '@/lib/server/http'
import { sendOutbox } from '@/lib/server/email'
import { getSettings } from '@/lib/server/settings'
import { sql } from '@/lib/server/sql'

export const POST = route<RoadmapSummaryRequest>({
  name: 'me.roadmap_summary',
  auth: 'user',
  stateChanging: true,
  body: RoadmapSummaryRequestSchema,
  maxBytes: 1_024,
  rate: { scope: 'me.roadmap_summary', max: 3, windowSec: 3600, by: 'user' },
}, async ({ user, body }) => {
  const db = sql()
  const [profile] = await db<{ email: string; locale: string; disabled: boolean }[]>`
    select email, locale, disabled from public.profiles where id = ${user!.id}`
  if (!profile || profile.disabled || !profile.email) {
    return Response.json({ ok: true, queued: false }, { status: 200, headers: { 'cache-control': 'no-store' } })
  }
  const payload = { expiry: body.expiry, ...(body.displayName ? { name: body.displayName } : {}) }
  const [row] = await db<{ id: string }[]>`
    insert into public.email_outbox (user_id, to_email, template, locale, priority, payload)
    values (${user!.id}, ${profile.email}, 'roadmap_summary', ${body.locale ?? profile.locale ?? 'en'}, 1, ${db.json(payload)})
    returning id`
  // Send after the response: the student sees the roadmap immediately, the email follows in seconds.
  after(async () => {
    const budget = (await getSettings()).email_daily_budget
    await sendOutbox(sql(), budget, { onlyIds: [row!.id] })
  })
  return Response.json({ ok: true, queued: true }, { status: 202, headers: { 'cache-control': 'no-store' } })
})
