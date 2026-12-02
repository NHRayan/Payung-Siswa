// Author: Nahid Hasan Rayan (NHR)
// Lite assistant: no model call. It scores the verified knowledge pack and returns options and a navigation target.
import type { KnowledgePack, Locale, AssistantReplyLite } from '@payung/contract'
import { pick } from '@payung/contract'

export const ASSISTANT_NAME = 'NHR'

const STOP = new Set(['the', 'is', 'are', 'where', 'what', 'when', 'how', 'do', 'does', 'my', 'of', 'to', 'in', 'for', 'and', 'or', 'can', 'me', 'it'])
const tokenize = (s: string): string[] =>
  s.toLowerCase().normalize('NFKC').split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 1 && !STOP.has(t))

interface Candidate { title: string; text: string; target: string; url: string | null; verified: boolean; titleTerms: Set<string>; terms: Set<string> }

function candidates(pack: KnowledgePack, locale: Locale): Candidate[] {
  const out: Candidate[] = []
  const add = (title: string, text: string, target: string, url: string | null, verified: boolean, extra: string[] = []) =>
    out.push({ title, text, target, url, verified, titleTerms: new Set(tokenize(title)), terms: new Set(tokenize([text, ...extra].join(' '))) })
  for (const r of pack.rules) add(pick(r.title, locale), pick(r.summary, locale), `/rules#${r.id}`, null, r.status === 'verified')
  for (const k of pack.kit) add(pick(k.title, locale), pick(k.summary, locale), `/kit/${k.id}`, k.url, k.status === 'verified', k.synonyms[locale] ?? k.synonyms.en ?? [])
  for (const o of pack.offices) add(pick(o.name, locale), o.services.map((s) => pick(s, locale)).join(' '), `/offices/${o.id}`, o.mapsUrl, o.status === 'verified')
  for (const t of pack.tasks) add(pick(t.title, locale), pick(t.summary, locale), `/help/${t.id}`, null, true, t.keywords)
  for (const f of pack.faq) if (f.status === 'published' && f.answer) add(pick(f.question, locale), pick(f.answer, locale), `/help#${f.id}`, null, true)
  return out
}

export function matchKnowledge(query: string, pack: KnowledgePack, locale: Locale = 'en'): AssistantReplyLite {
  const q = new Set(tokenize(query))
  const scored = candidates(pack, locale)
    .map((c) => ({ c, score: [...q].reduce((n, t) => n + (c.titleTerms.has(t) ? 2 : c.terms.has(t) ? 1 : 0), 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
  if (!scored.length) {
    return { mode: 'lite', answer: 'I do not have verified information on that. Please ask the office.', verified: false, sources: [], options: [{ label: 'Offices', target: '/offices' }], navigate: '/offices' }
  }
  const best = scored[0]!.c
  return {
    mode: 'lite',
    answer: best.text || best.title,
    verified: best.verified,
    sources: scored.map(({ c }) => ({ title: c.title, url: c.url })),
    options: scored.map(({ c }) => ({ label: c.title, target: c.target })),
    navigate: best.target,
  }
}
