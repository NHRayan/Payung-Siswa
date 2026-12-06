// Author: Nahid Hasan Rayan (NHR)
// Everything Ask NHR may answer from, and how it ranks it.
//   facts    official statements (facts.ts)
//   guide    how Payung works (guide.ts)
//   answers  written and approved by an admin from the review queue (loaded from the database)
// Ranking blends intent match, keyword overlap and similarity to known phrasings, then applies
// what students taught it: items rated helpful rise, items rated unhelpful sink. That is the
// reinforcement loop; it changes ranking, never the wording of a verified fact.
import { FACTS, type Fact, type Intent } from './facts'
import { GUIDE } from './guide'
import { detectIntents, normalize } from './understand'

export interface ApprovedAnswer {
  id: string
  question: string
  answer: string
  sourceTitle: string | null
  sourceUrl: string | null
  intents: string[]
  phrases: string[]
}

export interface ItemStat { shown: number; helpful: number; unhelpful: number }
export type Stats = Record<string, ItemStat>

export const BASE_ITEMS: Fact[] = [...FACTS, ...GUIDE]

export function answerToItem(a: ApprovedAnswer): Fact {
  return {
    id: `a_${a.id.replace(/-/g, '').slice(0, 12)}`,
    title: a.sourceTitle || a.question.slice(0, 80),
    text: a.answer,
    url: a.sourceUrl,
    intents: a.intents.filter(Boolean) as Intent[],
    keywords: tokens(a.question).slice(0, 12),
    phrases: [a.question, ...a.phrases].slice(0, 40),
    kind: 'answer',
  }
}

export class Knowledge {
  readonly items: Fact[]
  readonly byId: Map<string, Fact>
  constructor(answers: ApprovedAnswer[] = [], readonly stats: Stats = {}) {
    this.items = [...answers.map(answerToItem), ...BASE_ITEMS]
    this.byId = new Map(this.items.map((f) => [f.id, f]))
  }
  get(id: string) { return this.byId.get(id) }
}

const STOP = new Set(['the', 'a', 'an', 'is', 'are', 'do', 'does', 'i', 'my', 'me', 'to', 'of', 'in', 'on', 'for', 'and', 'or', 'it', 'can', 'what', 'how', 'when', 'where', 'which', 'who', 'should', 'will', 'be', 'with', 'at', 'you', 'your', 'this', 'that', 'there', 'have', 'has', 'get', 'need'])

/** Lower-case word stems: "renewing", "renewal" and "renew" meet at "renew". */
export function tokens(s: string): string[] {
  return s.toLowerCase().normalize('NFKC').split(/[^\p{L}\p{N}-]+/u)
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map((t) => t.replace(/(ing|ed|al|es|s)$/u, (m, _g, i: number) => (i >= 4 ? '' : m)))
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0
  let n = 0
  for (const x of a) if (b.has(x)) n++
  return n / (a.size + b.size - n)
}

/** Helpfulness as a Beta(1,1) posterior mean, mapped to a weight between 0.6 and 1.4. */
export function feedbackWeight(s: ItemStat | undefined): number {
  if (!s) return 1
  const mean = (s.helpful + 1) / (s.helpful + s.unhelpful + 2)
  return 0.6 + 0.8 * mean
}

export interface Scored { item: Fact; score: number }

export function rank(k: Knowledge, question: string, intentsIn?: Intent[], max = 4): Scored[] {
  const q = normalize(question).toLowerCase()
  const list = intentsIn ?? detectIntents(question)
  const intents = new Set(list)
  const primary = list[0]
  const words = new Set(tokens(q))
  const out: Array<Scored & { order: number }> = []
  k.items.forEach((f, order) => {
    let score = f.intents.reduce((n, i, idx) => n + (intents.has(i) ? (idx === 0 ? 4 : 2) : 0), 0)
    if (primary && f.intents[0] === primary) score += 1.5
    let phraseHit = false
    for (const kw of f.keywords) {
      if (kw.includes(' ')) { if (q.includes(kw)) { score += 2.5; phraseHit = true } }
      else if (words.has(kw) || words.has(tokens(kw)[0] ?? kw)) score += 1
    }
    const best = Math.max(0, ...(f.phrases ?? []).map((p) => jaccard(words, new Set(tokens(p)))))
    score += best * (f.kind === 'answer' ? 12 : 6)
    if (best >= 0.5) phraseHit = true
    // A guide item only competes fully when the question is about the app or names its feature.
    if (f.kind === 'guide' && !phraseHit && !intents.has('app') && !intents.has('reminders') && !intents.has('requests') && !intents.has('privacy') && !intents.has('account')) score *= 0.55
    if (score <= 0) return
    out.push({ item: f, score: score * feedbackWeight(k.stats[f.id]), order })
  })
  return out.sort((a, b) => b.score - a.score || a.order - b.order).slice(0, max).map(({ item, score }) => ({ item, score }))
}

/** 0 to 1: how sure the top match is. Used to decide between answering, explaining and asking a person. */
export function confidence(scored: Scored[]): number {
  const top = scored[0]?.score ?? 0
  const second = scored[1]?.score ?? 0
  if (top <= 0) return 0
  const strength = Math.min(1, top / 9)
  const margin = Math.min(1, (top - second) / Math.max(top, 1) + 0.5)
  return Math.round(strength * margin * 100) / 100
}
