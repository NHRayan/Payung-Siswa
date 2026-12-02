// Author: Nahid Hasan Rayan (NHR)
import { TelemetryBatchSchema, type TelemetryBatch } from '@payung/contract'
import { route, sha256 } from '@/lib/server/http'
import { env } from '@/lib/server/env'
import { sql } from '@/lib/server/sql'
import { getSettings } from '@/lib/server/settings'
import { normalizeQuery } from '@/lib/server/scrub'
import { klToday } from '@/lib/server/time'

export const POST = route<TelemetryBatch>({ name: 'telemetry.events', auth: 'none', body: TelemetryBatchSchema, stateChanging: true,
  rate: { scope: 'telemetry', max: 120, windowSec: 60 } }, async ({ body }) => {
  if (!body.telemetryEnabled || !(await getSettings()).telemetry_enabled) return new Response(null, { status: 204 })
  const anon = sha256(body.anonId + env().RATE_LIMIT_SALT).slice(0, 32)
  const day = klToday(Date.now())
  const db = sql()
  await db`insert into public.events ${db(body.events.map((e) => ({ anon_id: anon, name: e.name, props: db.json(e.props as never), locale: body.locale ?? null })))}`
  for (const e of body.events.filter((x) => x.name === 'search')) {
    const q = normalizeQuery(e.q ?? '') ?? '' // an empty key counts searches whose text was not safe to keep
    await db`insert into public.search_queries (day, q_norm, hits, n) values (${day}, ${q}, ${e.hits ?? 0}, 1)
             on conflict (day, q_norm) do update set n = public.search_queries.n + 1, hits = public.search_queries.hits + excluded.hits`
  }
  return new Response(null, { status: 204 })
})
