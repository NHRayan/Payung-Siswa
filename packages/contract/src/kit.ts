// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { LocalizedSchema, LocalizedListSchema } from './i18n'

export const GuideStepSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/),
  title: LocalizedSchema,
  body: LocalizedSchema,
})
export const GuideSchema = z.object({ steps: z.array(GuideStepSchema).min(1) })

export const KitItemSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{3,60}$/),
  category: z.string(),
  kind: z.enum(['link', 'guide']),
  title: LocalizedSchema,
  summary: LocalizedSchema,
  url: z.string().url(),
  sourceTitle: z.string().min(1),
  audience: z.record(z.string(), z.unknown()),
  status: z.enum(['verified', 'needs_verification', 'draft']),
  trackChanges: z.boolean(),
  linkState: z.enum(['unchecked', 'ok', 'redirected', 'broken', 'changed']),
  synonyms: LocalizedListSchema,
  guide: GuideSchema.nullable(),
  sort: z.number().int(),
})
export type KitItem = z.infer<typeof KitItemSchema>

export const KitSnapshotSchema = z.object({
  version: z.number().int().min(1),
  publishedAt: z.string(),
  items: z.array(KitItemSchema),
})
export type KitSnapshot = z.infer<typeof KitSnapshotSchema>
