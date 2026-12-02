// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { LocalizedSchema } from './i18n'

export const OfficeSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{3,40}$/),
  name: LocalizedSchema,
  campus: z.string(),
  building: z.string().nullable(),
  floor: z.string().nullable(),
  room: z.string().nullable(),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  /** A Google Maps deep link. No API key, no billing, opens the native app on phones. */
  mapsUrl: z.string().url().regex(/^https:\/\/www\.google\.com\/maps\//),
  hours: LocalizedSchema.nullable(),
  services: z.array(LocalizedSchema),
  taskKeywords: z.array(z.string()),
  status: z.enum(['verified', 'needs_verification']),
})
export type Office = z.infer<typeof OfficeSchema>

export const HelpTaskSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]{3,40}$/),
  title: LocalizedSchema,
  summary: LocalizedSchema,
  obligationType: z.enum(['student_pass', 'passport', 'insurance', 'ikad', 'medical_checkup']).nullable(),
  kitIds: z.array(z.string()),
  officeIds: z.array(z.string()),
  keywords: z.array(z.string()),
})
export type HelpTask = z.infer<typeof HelpTaskSchema>

export const FaqItemSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{3,40}$/),
  topic: LocalizedSchema,
  question: LocalizedSchema,
  answer: LocalizedSchema.nullable(),
  status: z.enum(['draft', 'published']),
  sourceTitle: z.string().nullable(),
})
export type FaqItem = z.infer<typeof FaqItemSchema>

export function mapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}
export function mapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
}
