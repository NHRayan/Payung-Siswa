// Author: Nahid Hasan Rayan (NHR)
// Ask NHR. Signed-in students only. The offline engine always has an answer; the model is used
// when a key is set and today's allowance is not used up. Only counts are logged, never text.
import { route } from '@/lib/server/http'
import { env } from '@/lib/server/env'
import { sql } from '@/lib/server/sql'
import { answerQuestion, DEFAULT_MODELS, type ProviderConfig } from '@/lib/server/nhr-ai'
import { ChatRequestSchema, type ChatRequest } from '@/lib/nhr/types'

export const maxDuration = 30

function providerConfig(): ProviderConfig | null {
  const e = env()
  if (!e.OPENROUTER_API_KEY || e.AI_PROVIDER === 'off') return null
  const models = (e.AI_MODEL ?? '').split(',').map((m) => m.trim()).filter(Boolean)
  return { apiKey: e.OPENROUTER_API_KEY, models: models.length ? models : DEFAULT_MODELS, siteUrl: e.SITE_URL, timeoutMs: 15_000 }
}

async function callsToday(): Promise<number> {
  const [row] = await sql()<{ n: number }[]>`select count(*)::int as n from public.ai_calls
    where provider = 'openrouter' and at >= (date_trunc('day', now() at time zone 'Asia/Kuala_Lumpur') at time zone 'Asia/Kuala_Lumpur')`
  return row?.n ?? 0
}

export const POST = route<ChatRequest>({ name: 'assistant.chat', auth: 'user', stateChanging: true, body: ChatRequestSchema, maxBytes: 4_096,
  rate: { scope: 'assistant.chat', max: 20, windowSec: 600, by: 'user' } },
  async ({ body, ipHash }) => {
    const started = performance.now()
    const provider = providerConfig()
    const cap = Number(env().ASSISTANT_DAILY_CAP) || 45
    const withinCap = provider ? (await callsToday()) < cap : false
    const { reply, log } = await answerQuestion(body, { provider, withinCap })
    const calledModel = log.model !== null || log.outcome === 'error'
    await sql()`insert into public.ai_calls (provider, intent, mode, outcome, validation_ok, tokens_in, tokens_out, latency_ms, reply_id, locale, ip_hash)
      values (${calledModel ? 'openrouter' : 'offline'}, ${log.intent}, ${reply.mode === 'ai' ? 'ai' : 'lite'}, ${log.outcome}, ${log.validationOk},
        ${log.tokensIn}, ${log.tokensOut}, ${Math.round(performance.now() - started)}, ${reply.id}, ${body.locale}, ${ipHash})`
      .catch(() => undefined)
    return Response.json(reply, { headers: { 'cache-control': 'no-store' } })
  })
