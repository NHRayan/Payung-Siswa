// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'

// Unified cases and real appointments. A booking is a REQUEST until staff confirm it.

export const CASE_STATUSES = ['open', 'triage', 'awaiting_student', 'in_progress', 'resolved', 'closed'] as const
export const CaseStatusSchema = z.enum(CASE_STATUSES)
export const CASE_TYPES = ['enquiry', 'service_request', 'appointment', 'ai_escalation', 'complaint', 'referral'] as const
export const CaseTypeSchema = z.enum(CASE_TYPES)
export const APPOINTMENT_STATUSES = ['requested', 'confirmed', 'declined', 'cancelled', 'completed', 'no_show'] as const
export const AppointmentStatusSchema = z.enum(APPOINTMENT_STATUSES)
export const APPOINTMENT_ACTIONS = ['confirm', 'decline', 'cancel', 'reschedule', 'complete', 'no_show'] as const
export const AppointmentActionSchema = z.enum(APPOINTMENT_ACTIONS)

const Key = z.string().trim().min(8).max(64)
const Uuid = z.string().uuid()

/** POST /api/v1/appointments. Send a fresh random idempotencyKey per booking attempt and reuse it on retry. */
export const AppointmentBookRequestSchema = z.object({
  appointmentTypeId: z.string().regex(/^[a-z0-9-]{3,40}$/),
  slotId: Uuid,
  topic: z.string().trim().min(1).max(120),
  summary: z.string().trim().max(500).optional(),
  idempotencyKey: Key,
}).strict()
export type AppointmentBookRequest = z.infer<typeof AppointmentBookRequestSchema>

/** POST /api/v1/cases. Students open enquiries, service requests and complaints. Complaints are always restricted. */
export const CaseOpenRequestSchema = z.object({
  type: z.enum(['enquiry', 'service_request', 'complaint']),
  routeTo: z.enum(['utm_staff', 'iss']).optional(),
  category: z.string().trim().max(40).optional(),
  subject: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(2000),
  idempotencyKey: Key,
}).strict()
export type CaseOpenRequest = z.infer<typeof CaseOpenRequestSchema>

/** POST /api/v1/cases/:id/messages */
export const CaseMessageRequestSchema = z.object({ body: z.string().trim().min(1).max(2000) }).strict()
export type CaseMessageRequest = z.infer<typeof CaseMessageRequestSchema>

/** POST /api/v1/staff/cases/:id/messages. internal notes never reach the student. */
export const StaffMessageRequestSchema = z.object({ body: z.string().trim().min(1).max(2000), visibility: z.enum(['student', 'internal']) }).strict()
export type StaffMessageRequest = z.infer<typeof StaffMessageRequestSchema>

/** POST /api/v1/staff/cases/:id/transition. The reason stays internal. */
export const CaseTransitionRequestSchema = z.object({ to: CaseStatusSchema, reason: z.string().trim().max(300).optional(), expectedVersion: z.number().int().positive() }).strict()
export type CaseTransitionRequest = z.infer<typeof CaseTransitionRequestSchema>

/** POST /api/v1/staff/cases/:id/assign. assigneeId null hands the case back to the queue. */
export const CaseAssignRequestSchema = z.object({ assigneeId: Uuid.nullable(), expectedVersion: z.number().int().positive() }).strict()
export type CaseAssignRequest = z.infer<typeof CaseAssignRequestSchema>

/** POST /api/v1/staff/appointments/:id/action. The reason on decline, cancel and reschedule is shown to the student. */
export const AppointmentActionRequestSchema = z.object({
  action: AppointmentActionSchema,
  expectedVersion: z.number().int().positive(),
  reason: z.string().trim().max(300).optional(),
  newSlotId: Uuid.optional(),
}).strict()
export type AppointmentActionRequest = z.infer<typeof AppointmentActionRequestSchema>

/** POST /api/v1/appointments/:id/cancel */
export const AppointmentCancelRequestSchema = z.object({ expectedVersion: z.number().int().positive() }).strict()
export type AppointmentCancelRequest = z.infer<typeof AppointmentCancelRequestSchema>

export const AppointmentBookResponseSchema = z.object({
  appointmentId: Uuid, caseId: Uuid, ref: z.string(), status: z.literal('requested'), replayed: z.boolean(),
})
export const CaseOpenResponseSchema = z.object({ caseId: Uuid, ref: z.string(), replayed: z.boolean() })
