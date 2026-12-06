// Author: Nahid Hasan Rayan (NHR)
// Ask NHR's memory and learning loop, on the server.
//   Questions   every answered question is stored redacted and without a user id, unless the
//               student turned "Help improve Ask NHR" off. Weak or disliked answers go to review.
//   Review      admins see questions grouped by meaning, write an approved answer once, and every
//               similar question gets it from then on. Its phrasings teach retrieval.
//   Feedback    helpful / not helpful moves each cited item up or down in ranking.
//   Memory      with "Remember my conversations" on, a small context per student: topics asked,
//               plans stated, and the last few turns, all redacted. Off deletes it.
//   Dataset     approved answers and well-rated replies export as chat-format JSONL, ready to
//               fine-tune a UTM-focused model later. Only questions from students who allowed it.
import { z } from 'zod'
import { createHash } from 'node:crypto'
import type { Sql } from './sql'
import { audit } from './admin'
import { ApiError } from './errors'
import { redactForModel } from './nhr-ai'
import { INTENTS, type Intent } from '@/lib/nhr/facts'
import { Knowledge, tokens, type ApprovedAnswer, type Stats } from '@/lib/nhr/knowledge'
import type { NhrReply } from '@/lib/nhr/types'

// ---------------------------------------------------------------- grouping

/** Questions that mean the same thing share a cluster: same content words, any order. */
export function clusterOf(question: string): string {
  const words = [...new Set(tokens(redactForModel(question)))].sort().join(' ')
  return createHash('sha256').update(words || question.toLowerCase().trim()).digest('hex').slice(0, 24)
}

// ---------------------------------------------------------------- knowledge cache

let cache: { at: number; k: Knowledge } | null = null
const TTL_MS = 60_000

export function invalidateKnowledge() { cache = null }

export async function loadKnowledge(db: Sql, nowMs = Date.now()): Promise<Knowledge> {
  if (cache && nowMs - cache.at < TTL_MS) return cache.k
  const [answers, stats] = await Promise.all([
    db<ApprovedAnswer[]>`select id, question, answer, source_title as "sourceTitle", source_url as "sourceUrl", intents, phrases
      from public.nhr_answers where status = 'published' order by updated_at desc limit 500`,
    db<{ itemId: string; shown: number; helpful: number; unhelpful: number }[]>`
      select item_id as "itemId", shown, helpful, unhelpful from public.nhr_item_stats`,
  ])
  const s: Stats = {}
  for (const r of stats) s[r.itemId] = { shown: r.shown, helpful: r.helpful, unhelpful: r.unhelpful }
  const k = new Knowledge([...answers], s)
  cache = { at: nowMs, k }
  return k
}

// ---------------------------------------------------------------- student preferences

export interface NhrPrefs { remember: boolean; improve: boolean }

/** remember is opt-in; improve (anonymous, redacted questions) is on unless turned off. */
export async function getPrefs(db: Sql, userId: string): Promise<NhrPrefs> {
  const rows = await db<{ scope: string; granted: boolean }[]>`
    select scope, granted from public.consents where user_id = ${userId} and scope in ('nhr_memory', 'nhr_improve')`
  const get = (s: string) => rows.find((r) => r.scope === s)?.granted
  return { remember: get('nhr_memory') ?? false, improve: get('nhr_improve') ?? true }
}

export const PrefsSchema = z.object({ remember: z.boolean().optional(), improve: z.boolean().optional() })

export async function setPrefs(db: Sql, userId: string, p: z.infer<typeof PrefsSchema>): Promise<NhrPrefs> {
  const rows = [
    ...(p.remember === undefined ? [] : [{ user_id: userId, scope: 'nhr_memory', granted: p.remember, version: 'nhr-1' }]),
    ...(p.improve === undefined ? [] : [{ user_id: userId, scope: 'nhr_improve', granted: p.improve, version: 'nhr-1' }]),
  ]
  if (rows.length) {
    await db`insert into public.consents ${db(rows, 'user_id', 'scope', 'granted', 'version')}
      on conflict (user_id, scope) do update set granted = excluded.granted, version = excluded.version`
  }
  if (p.remember === false) await clearMemory(db, userId)
  return getPrefs(db, userId)
}

// ---------------------------------------------------------------- memory

export interface MemoryTurn { q: string; a: string; intents: string[]; at: string }
export interface Memory { topics: Record<string, { n: number; at: string }>; goals: { text: string; at: string }[]; turns: MemoryTurn[]; updatedAt: string | null }

const EMPTY: Memory = { topics: {}, goals: [], turns: [], updatedAt: null }

export async function getMemory(db: Sql, userId: string): Promise<Memory> {
  const [row] = await db<{ topics: Memory['topics']; goals: Memory['goals']; turns: MemoryTurn[]; updatedAt: Date }[]>`
    select topics, goals, turns, updated_at as "updatedAt" from public.nhr_memory where user_id = ${userId}`
  return row ? { topics: row.topics, goals: row.goals, turns: row.turns, updatedAt: new Date(row.updatedAt).toISOString() } : { ...EMPTY }
}

/** The memory as the model sees it: most-asked topics and stated plans. */
export function memoryContext(m: Memory) {
  const topics = Object.entries(m.topics).sort((a, b) => b[1].n - a[1].n).slice(0, 5).map(([t]) => t)
  return { topics, goals: m.goals.slice(-4).map((g) => g.text) }
}

/** Pure: the next memory after one turn. Everything stored is redacted. */
export function nextMemory(m: Memory, turn: { q: string; a: string; intents: string[]; goal: string | null }, nowIso: string): Memory {
  const topics = { ...m.topics }
  for (const i of turn.intents.slice(0, 3)) {
    if (!INTENTS.includes(i as Intent) || i === 'emergency') continue
    topics[i] = { n: (topics[i]?.n ?? 0) + 1, at: nowIso }
  }
  const goals = [...m.goals]
  if (turn.goal) {
    const g = redactForModel(turn.goal).slice(0, 80)
    const same = goals.findIndex((x) => x.text === g)
    if (same >= 0) goals.splice(same, 1)
    goals.push({ text: g, at: nowIso })
  }
  const turns = [...m.turns, { q: redactForModel(turn.q).slice(0, 200), a: redactForModel(turn.a).slice(0, 300), intents: turn.intents.slice(0, 4), at: nowIso }]
  return { topics, goals: goals.slice(-6), turns: turns.slice(-8), updatedAt: nowIso }
}

export async function rememberTurn(db: Sql, userId: string, turn: { q: string; a: string; intents: string[]; goal: string | null }, now = new Date()) {
  const m = nextMemory(await getMemory(db, userId), turn, now.toISOString())
  await db`insert into public.nhr_memory (user_id, topics, goals, turns, updated_at)
    values (${userId}, ${db.json(m.topics as never)}, ${db.json(m.goals as never)}, ${db.json(m.turns as never)}, now())
    on conflict (user_id) do update set topics = excluded.topics, goals = excluded.goals, turns = excluded.turns, updated_at = now()`
}

export async function clearMemory(db: Sql, userId: string) {
  await db`delete from public.nhr_memory where user_id = ${userId}`
}

export async function forgetGoal(db: Sql, userId: string, text: string) {
  const m = await getMemory(db, userId)
  const goals = m.goals.filter((g) => g.text !== text)
  await db`update public.nhr_memory set goals = ${db.json(goals as never)} where user_id = ${userId}`
}

// ---------------------------------------------------------------- logging

/** Which answers a person should look at. */
export function initialStatus(reply: NhrReply): 'new' | 'needs_review' {
  if (reply.kind === 'smalltalk' || reply.kind === 'thanks') return 'new'
  if (reply.answer_status === 'out_of_scope' || reply.answer_status === 'needs_human' || reply.answer_status === 'conflict') return 'needs_review'
  if (reply.reason === 'invalid' || (reply.confidence ?? 1) < 0.3) return 'needs_review'
  return 'new'
}

export async function logQuestion(db: Sql, x: { question: string; reply: NhrReply; locale: string; model: string | null; latencyMs: number; trainable: boolean }) {
  const r = x.reply
  const cited = r.citations.map((c) => c.id).slice(0, 6)
  await db`insert into public.nhr_questions (reply_id, question, cluster, locale, kind, intents, mode, answer, answer_status, cited, confidence, model, latency_ms, status, trainable)
    values (${r.id}, ${redactForModel(x.question).slice(0, 600)}, ${clusterOf(x.question)}, ${x.locale}, ${r.kind ?? null},
      ${(r.intents ?? []).slice(0, 6)}, ${r.mode}, ${redactForModel(r.answer).slice(0, 2400)}, ${r.answer_status}, ${cited},
      ${r.confidence ?? null}, ${x.model ? x.model.slice(0, 120) : null}, ${x.latencyMs}, ${initialStatus(r)}, ${x.trainable})
    on conflict (reply_id) do nothing`
  if (cited.length) {
    await db`insert into public.nhr_item_stats (item_id, shown) select unnest(${cited}::text[]), 1
      on conflict (item_id) do update set shown = nhr_item_stats.shown + 1, updated_at = now()`
  }
}

/** A thumbs rating teaches ranking and flags disliked answers for review. Rating twice does nothing. */
export async function recordFeedback(db: Sql, replyId: string, helpful: boolean, reason: string | null) {
  const rows = await db<{ cited: string[] }[]>`update public.nhr_questions set
      feedback = ${helpful ? 1 : -1}, feedback_reason = ${reason},
      status = case when ${!helpful} and status in ('new', 'fine') then 'needs_review' else status end
    where reply_id = ${replyId} and feedback is null returning cited`
  const cited = rows[0]?.cited ?? []
  if (!cited.length) return
  await db`insert into public.nhr_item_stats (item_id, helpful, unhelpful)
    select unnest(${cited}::text[]), ${helpful ? 1 : 0}, ${helpful ? 0 : 1}
    on conflict (item_id) do update set helpful = nhr_item_stats.helpful + excluded.helpful,
      unhelpful = nhr_item_stats.unhelpful + excluded.unhelpful, updated_at = now()`
  invalidateKnowledge()
}

// ---------------------------------------------------------------- admin review

export const ReviewStatus = z.enum(['needs_review', 'answered', 'all'])

export interface ClusterRow {
  cluster: string; n: number; last: string; sample: string; answer: string | null; mode: string; status: string
  up: number; down: number; minConfidence: number | null; intents: string[]; answerId: string | null
}

export async function reviewOverview(db: Sql) {
  const [o] = await db<{ total: number; ai: number; faq: number; offline: number; up: number; down: number; review: number; answers: number }[]>`
    select count(*)::int as total,
      count(*) filter (where mode = 'ai')::int as ai,
      count(*) filter (where mode = 'faq')::int as faq,
      count(*) filter (where mode in ('offline', 'guide'))::int as offline,
      count(*) filter (where feedback = 1)::int as up,
      count(*) filter (where feedback = -1)::int as down,
      (select count(distinct cluster) from public.nhr_questions where status = 'needs_review')::int as review,
      (select count(*) from public.nhr_answers where status = 'published')::int as answers
    from public.nhr_questions where created_at > now() - interval '7 days'`
  return o!
}

export async function reviewClusters(db: Sql, status: z.infer<typeof ReviewStatus>, q: string | null): Promise<ClusterRow[]> {
  const like = q ? `%${q.replace(/[%_\\]/g, (m) => '\\' + m)}%` : null
  return db<ClusterRow[]>`
    select cluster, count(*)::int as n, max(created_at) as last,
      (array_agg(question order by created_at desc))[1] as sample,
      (array_agg(answer order by created_at desc))[1] as answer,
      (array_agg(mode order by created_at desc))[1] as mode,
      case when bool_or(status = 'needs_review') then 'needs_review' when bool_or(status = 'answered') then 'answered'
           when bool_or(status = 'dismissed') then 'dismissed' when bool_or(status = 'fine') then 'fine' else 'new' end as status,
      count(*) filter (where feedback = 1)::int as up, count(*) filter (where feedback = -1)::int as down,
      min(confidence) as "minConfidence",
      (select array_agg(distinct i) from public.nhr_questions q2, unnest(q2.intents) i where q2.cluster = q.cluster) as intents,
      (array_agg(answer_id) filter (where answer_id is not null))[1] as "answerId"
    from public.nhr_questions q
    where created_at > now() - interval '180 days'
      and (${like}::text is null or question ilike ${like})
    group by cluster
    having ${status} = 'all'
      or (${status} = 'needs_review' and bool_or(status = 'needs_review'))
      or (${status} = 'answered' and bool_or(status = 'answered'))
    order by bool_or(status = 'needs_review') desc, count(*) desc, max(created_at) desc
    limit 100`
}

export async function clusterDetail(db: Sql, cluster: string) {
  if (!/^[0-9a-f]{24}$/.test(cluster)) throw new ApiError('NOT_FOUND', 'Not found.')
  return db`select id::text, created_at as "at", question, answer, mode, answer_status as "answerStatus", cited, feedback,
      feedback_reason as "feedbackReason", status, confidence, kind, intents, model, locale
    from public.nhr_questions where cluster = ${cluster} order by created_at desc limit 40`
}

export const ClusterStatusSchema = z.object({ cluster: z.string().regex(/^[0-9a-f]{24}$/), status: z.enum(['fine', 'dismissed', 'needs_review']) })

export async function setClusterStatus(db: Sql, adminId: string, b: z.infer<typeof ClusterStatusSchema>) {
  const r = await db`update public.nhr_questions set status = ${b.status} where cluster = ${b.cluster} and status <> 'answered'`
  await audit(db, adminId, 'nhr.cluster.' + b.status, b.cluster, { rows: r.count })
  return { updated: r.count }
}

export const PublishSchema = z.object({
  id: z.string().uuid().optional(),
  cluster: z.string().regex(/^[0-9a-f]{24}$/).optional(),
  question: z.string().trim().min(2).max(300),
  answer: z.string().trim().min(2).max(2000),
  sourceTitle: z.string().trim().max(120).nullable().default(null),
  sourceUrl: z.string().trim().url().startsWith('https://').max(500).nullable().default(null),
  intents: z.array(z.enum(INTENTS as [Intent, ...Intent[]])).max(6).default([]),
  phrases: z.array(z.string().trim().min(2).max(200)).max(30).default([]),
  status: z.enum(['published', 'draft']).default('published'),
})

export async function publishAnswer(db: Sql, adminId: string, b: z.infer<typeof PublishSchema>) {
  // The questions students actually asked become phrasings, so similar questions match next time.
  const asked = b.cluster
    ? (await db<{ question: string }[]>`select distinct question from public.nhr_questions where cluster = ${b.cluster} limit 30`).map((r) => r.question)
    : []
  const phrases = [...new Set([...b.phrases, ...asked].map((p) => p.slice(0, 200)))].slice(0, 40)
  const intents = b.intents.length ? b.intents : []
  const published = b.status === 'published'
  const [row] = b.id
    ? await db<{ id: string }[]>`update public.nhr_answers set question = ${b.question}, answer = ${b.answer}, source_title = ${b.sourceTitle},
        source_url = ${b.sourceUrl}, intents = ${intents}, phrases = ${phrases}, status = ${b.status}, version = version + 1,
        updated_by = ${adminId}, published_at = case when ${published} then now() else published_at end
      where id = ${b.id} returning id`
    : await db<{ id: string }[]>`insert into public.nhr_answers (question, answer, source_title, source_url, intents, phrases, status, created_by, updated_by, published_at)
        values (${b.question}, ${b.answer}, ${b.sourceTitle}, ${b.sourceUrl}, ${intents}, ${phrases}, ${b.status}, ${adminId}, ${adminId}, ${published ? new Date() : null})
        returning id`
  if (!row) throw new ApiError('NOT_FOUND', 'Answer not found.')
  if (b.cluster && published) await db`update public.nhr_questions set status = 'answered', answer_id = ${row.id} where cluster = ${b.cluster}`
  await audit(db, adminId, b.id ? 'nhr.answer.update' : 'nhr.answer.publish', row.id, { cluster: b.cluster ?? null, status: b.status })
  invalidateKnowledge()
  return { id: row.id }
}

export async function listAnswers(db: Sql) {
  return db`select a.id, a.question, a.answer, a.source_title as "sourceTitle", a.source_url as "sourceUrl", a.intents, a.phrases,
      a.status, a.version, a.updated_at as "updatedAt",
      coalesce(s.shown, 0) as shown, coalesce(s.helpful, 0) as helpful, coalesce(s.unhelpful, 0) as unhelpful
    from public.nhr_answers a left join public.nhr_item_stats s on s.item_id = 'a_' || left(replace(a.id::text, '-', ''), 12)
    where a.status <> 'retired' order by a.updated_at desc limit 200`
}

export async function retireAnswer(db: Sql, adminId: string, id: string) {
  const r = await db`update public.nhr_answers set status = 'retired', updated_by = ${adminId} where id = ${id}`
  if (!r.count) throw new ApiError('NOT_FOUND', 'Answer not found.')
  await db`update public.nhr_questions set status = 'needs_review', answer_id = null where answer_id = ${id}`
  await audit(db, adminId, 'nhr.answer.retire', id)
  invalidateKnowledge()
  return { ok: true }
}

// ---------------------------------------------------------------- dataset

export const SYSTEM_FOR_TRAINING = 'You are NHR, the assistant for international students at UTM Kuala Lumpur. Answer only from verified UTM, EMGS and Payung information, never invent dates or fees, and send the student to the right office when unsure.'

/** Chat-format JSONL (one {"messages": [...]} per line). Redacted text only; only students who allowed it. */
export async function exportDataset(db: Sql, adminId: string): Promise<{ jsonl: string; rows: number }> {
  const [answers, rated] = await Promise.all([
    db<{ question: string; answer: string; phrases: string[] }[]>`select question, answer, phrases from public.nhr_answers where status = 'published'`,
    db<{ question: string; answer: string; mode: string; locale: string | null }[]>`
      select question, answer, mode, locale from public.nhr_questions
      where trainable and feedback = 1 and answer is not null and answer_status in ('supported', 'partial')
      order by created_at desc limit 5000`,
  ])
  const line = (user: string, assistant: string, meta: Record<string, unknown>) =>
    JSON.stringify({ messages: [{ role: 'system', content: SYSTEM_FOR_TRAINING }, { role: 'user', content: user }, { role: 'assistant', content: assistant }], meta })
  const out: string[] = []
  for (const a of answers) for (const q of [a.question, ...a.phrases.slice(0, 10)]) out.push(line(redactForModel(q), a.answer, { source: 'approved' }))
  for (const r of rated) out.push(line(r.question, r.answer, { source: 'rated_helpful', mode: r.mode, locale: r.locale }))
  await audit(db, adminId, 'nhr.dataset.export', undefined, { rows: out.length })
  return { jsonl: out.join('\n') + (out.length ? '\n' : ''), rows: out.length }
}
