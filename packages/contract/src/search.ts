// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { LocaleSchema } from './i18n'
import { RuleSchema } from './rules'
import { KitItemSchema } from './kit'
import { OfficeSchema, HelpTaskSchema, FaqItemSchema } from './offices'

export const SearchItemSchema = z.object({
  id: z.string(),
  type: z.enum(['kit', 'guide_step', 'office', 'rule', 'faq', 'task']),
  title: z.string(),
  text: z.string(),
  category: z.string().nullable(),
  synonyms: z.array(z.string()),
  /** An app path. Hash parts are plain ASCII names. */
  target: z.string().startsWith('/'),
  /** False for synonyms and text that have not been reviewed by a native speaker. */
  reviewed: z.boolean(),
})
export const SearchIndexSchema = z.object({
  locale: LocaleSchema,
  ruleSetVersion: z.number().int().nullable(),
  kitVersion: z.number().int().nullable(),
  items: z.array(SearchItemSchema),
})
export type SearchItem = z.infer<typeof SearchItemSchema>
export type SearchIndex = z.infer<typeof SearchIndexSchema>

export const KnowledgePackSchema = z.object({
  ruleSetVersion: z.number().int().nullable(),
  kitVersion: z.number().int().nullable(),
  rules: z.array(RuleSchema),
  kit: z.array(KitItemSchema),
  offices: z.array(OfficeSchema),
  tasks: z.array(HelpTaskSchema),
  faq: z.array(FaqItemSchema),
})
export type KnowledgePack = z.infer<typeof KnowledgePackSchema>

/** Shape of a lite assistant reply. The frontend assembles it from the knowledge pack with no model call. */
export const AssistantReplyLiteSchema = z.object({
  mode: z.literal('lite'),
  answer: z.string(),
  verified: z.boolean(),
  sources: z.array(z.object({ title: z.string(), url: z.string().nullable() })),
  options: z.array(z.object({ label: z.string(), target: z.string() })),
  navigate: z.string().nullable(),
})
export type AssistantReplyLite = z.infer<typeof AssistantReplyLiteSchema>
