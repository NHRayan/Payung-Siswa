// Author: Nahid Hasan Rayan (NHR)
// Ask NHR. Signed-in students only. Direct questions are answered at once from checked facts and
// approved answers; questions that need an explanation go to the model while today's allowance
// lasts. The question is stored redacted and without a user id (unless the student turned that
// off) so the team can review and improve answers. With "Remember my conversations" on, a small
// redacted context is kept for follow-ups.
import { route } from '@/lib/server/http'
import { env } from '@/lib/server/env'
import { sql } from '@/lib/server/sql'
import { answerQuestion, DEFAULT_MODELS, redactForModel, type ProviderConfig } from '@/lib/server/nhr-ai'
import { getMemory, getPrefs, loadKnowledge, logQuestion, memoryContext, rememberTurn } from '@/lib/server/nhr-store'
import { ChatRequestSchema, type ChatRequest } from '@/lib/nhr/types'
import { clientOf, injectionSigns, record } from '@/lib/server/security'

export const maxDuration = 30

function providerConfig(): ProviderConfig | null {
  const e = env()
  if (!e.OPENROUTER_API_KEY || e.AI_PROVIDER === 'off') return null
  const models = (e.AI_MODEL ?? '').split(',').map((m) => m.trim()).filter(Boolean)
  return { apiKey: e.OPENROUTER_API_KEY, models: models.length ? models : DEFAULT_MODELS, siteUrl: e.SITE_URL, timeoutMs: 22_000 }
}

async function callsToday(): Promise<number> {
  const [row] = await sql()<{ n: number }[]>`select count(*)::int as n from public.ai_calls
    where provider = 'openrouter' and at >= (date_trunc('day', now() at time zone 'Asia/Kuala_Lumpur') at time zone 'Asia/Kuala_Lumpur')`
  return row?.n ?? 0
}

const quiet = <T>(p: Promise<T>) => p.catch((e: unknown) => {
  console.error(JSON.stringify({ level: 'error', route: 'assistant.chat', msg: 'store failed', detail: e instanceof Error ? e.message.slice(0, 160) : null }))
  return undefined
})

export const POST = route<ChatRequest>({ name: 'assistant.chat', auth: 'user', stateChanging: true, body: ChatRequestSchema, maxBytes: 8_192,
  rate: { scope: 'assistant.chat', max: 20, windowSec: 600, by: 'user' } },
  async ({ body, ipHash, user, req }) => {
    const started = performance.now()
    const db = sql()
    // Red-team probing is answered normally (rules decide, output is validated) but made visible.
    const signs = injectionSigns(body.question)
    if (signs.length) await quiet(record(db, { kind: 'prompt_injection', severity: signs.length > 1 ? 'high' : 'medium', client: clientOf(req), userId: user!.id, email: user!.email ?? null,
      detail: { signs, sample: redactForModel(body.question).slice(0, 160) } }))
    const provider = providerConfig()
    const cap = Number(env().ASSISTANT_DAILY_CAP) || 45
    const [withinCap, knowledge, prefs] = await Promise.all([
      provider ? callsToday().then((n) => n < cap) : Promise.resolve(false),
      loadKnowledge(db).catch(() => undefined),
      getPrefs(db, user!.id).catch(() => ({ remember: false, improve: false })),
    ])
    const memory = prefs.remember ? await getMemory(db, user!.id).catch(() => null) : null
    const { reply, log, goal } = await answerQuestion(body, { provider, withinCap, knowledge, memory: memory ? memoryContext(memory) : null })
    const latencyMs = Math.round(performance.now() - started)
    const calledModel = log.model !== null || log.outcome === 'error'
    await Promise.all([
      quiet(db`insert into public.ai_calls (provider, intent, mode, outcome, validation_ok, tokens_in, tokens_out, latency_ms, reply_id, locale, ip_hash)
        values (${calledModel ? 'openrouter' : 'offline'}, ${log.intent}, ${reply.mode === 'ai' ? 'ai' : 'lite'}, ${log.outcome}, ${log.validationOk},
          ${log.tokensIn}, ${log.tokensOut}, ${latencyMs}, ${reply.id}, ${body.locale}, ${ipHash})`),
      prefs.improve ? quiet(logQuestion(db, { question: body.question, reply, locale: body.locale, model: log.model, latencyMs, trainable: true })) : null,
      prefs.remember && reply.kind !== 'emergency' ? quiet(rememberTurn(db, user!.id, { q: body.question, a: reply.answer, intents: reply.intents ?? [], goal })) : null,
    ])
    return Response.json(reply, { headers: { 'cache-control': 'no-store' } })
  })
