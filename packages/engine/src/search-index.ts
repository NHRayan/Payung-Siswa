// Author: Nahid Hasan Rayan (NHR)
// Pure builder for the per-locale search index and the knowledge pack. The server feeds it rows, tests feed it seeds.
import type { Locale, SearchIndex, SearchItem, KnowledgePack } from '@payung/contract'
import { pick } from '@payung/contract'

export type IndexSources = KnowledgePack

/** Hash names are plain ASCII letters, digits and hyphens. */
export const hashName = (key: string): string => key.replace(/_/g, '-')

export function publishedKit(src: IndexSources) {
  return src.kit.filter((k) => k.status !== 'draft')
}

export function buildSearchIndex(locale: Locale, src: IndexSources): SearchIndex {
  const items: SearchItem[] = []
  const reviewed = locale === 'en'
  const synFor = (list: { [k in Locale]?: string[] }) => [...(list[locale] ?? []), ...(locale === 'en' ? [] : list.en ?? [])]

  for (const k of publishedKit(src)) {
    items.push({ id: k.id, type: 'kit', title: pick(k.title, locale), text: pick(k.summary, locale), category: k.category,
      synonyms: synFor(k.synonyms), target: `/kit/${k.id}`, reviewed })
    for (const s of k.guide?.steps ?? []) {
      items.push({ id: `${k.id}.${s.key}`, type: 'guide_step', title: pick(s.title, locale), text: pick(s.body, locale),
        category: k.category, synonyms: [], target: `/kit/${k.id}#${hashName(s.key)}`, reviewed })
    }
  }
  for (const o of src.offices) {
    const where = [o.building, o.floor ? `Level ${o.floor}` : null].filter(Boolean).join(' ')
    items.push({ id: o.id, type: 'office', title: pick(o.name, locale),
      text: [...o.services.map((s) => pick(s, locale)), where].filter(Boolean).join('. '),
      category: o.campus, synonyms: o.taskKeywords, target: `/offices/${o.id}`, reviewed })
  }
  for (const r of src.rules) {
    items.push({ id: r.id, type: 'rule', title: pick(r.title, locale), text: pick(r.summary, locale), category: null,
      synonyms: [], target: `/rules#${r.id}`, reviewed })
  }
  for (const t of src.tasks) {
    items.push({ id: t.id, type: 'task', title: pick(t.title, locale), text: pick(t.summary, locale), category: null,
      synonyms: t.keywords, target: `/help/${t.id}`, reviewed })
  }
  for (const f of src.faq) {
    items.push({ id: f.id, type: 'faq', title: pick(f.topic, locale),
      text: f.status === 'published' && f.answer ? pick(f.answer, locale) : pick(f.question, locale),
      category: null, synonyms: [], target: `/help#${f.id}`, reviewed })
  }
  return { locale, ruleSetVersion: src.ruleSetVersion, kitVersion: src.kitVersion, items }
}

/** The lite assistant only ever sees published, non-draft content. Unpublished FAQ answers are dropped. */
export function buildKnowledgePack(src: IndexSources): KnowledgePack {
  return { ...src, kit: publishedKit(src), faq: src.faq.map((f) => (f.status === 'published' ? f : { ...f, answer: null })) }
}
