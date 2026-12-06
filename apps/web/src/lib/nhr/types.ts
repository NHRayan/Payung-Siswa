// Author: Nahid Hasan Rayan (NHR)
// The Ask NHR request and reply contract, shared by the server route, the offline engine and the page.
import { z } from 'zod'

export const AnswerStatus = z.enum(['supported', 'partial', 'conflict', 'needs_human', 'out_of_scope'])
export type AnswerStatus = z.infer<typeof AnswerStatus>

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** What the page sends about the student's plan: dates and step status only. Never a name, matric or document. */
export const PlanSummarySchema = z.object({
  expiry: Day.nullable(),
  done: z.array(z.string().max(40)).max(20),
  today: Day,
})
export type PlanSummary = z.infer<typeof PlanSummarySchema>

export const ChatRequestSchema = z.object({
  question: z.string().trim().min(2).max(500),
  locale: z.enum(['en', 'ms', 'zh-Hans', 'ar']).default('en'),
  plan: PlanSummarySchema.nullable().default(null),
})
export type ChatRequest = z.infer<typeof ChatRequestSchema>

export interface Citation { id: string; title: string; url: string | null; text: string }
export interface NextAction { label: string; href: string }

export interface NhrReply {
  id: string
  mode: 'ai' | 'offline'
  /** Why the offline engine answered, when it did. */
  reason: 'no_key' | 'cap' | 'provider_error' | 'timeout' | 'invalid' | 'offline' | 'safety' | null
  answer: string
  answer_status: AnswerStatus
  citations: Citation[]
  next_actions: NextAction[]
  uncertainty: string | null
  requires_human: boolean
}

/** What the model must return. Citations are fact IDs only; the server resolves them. */
export const ModelReplySchema = z.object({
  answer: z.string().min(1).max(1600),
  answer_status: AnswerStatus,
  citations: z.array(z.string().max(40)).max(6).default([]),
  next_actions: z.array(z.object({ label: z.string().min(1).max(60), href: z.string().max(300) })).max(4).default([]),
  uncertainty: z.string().max(400).nullable().default(null),
  requires_human: z.boolean().default(false),
})
export type ModelReply = z.infer<typeof ModelReplySchema>
