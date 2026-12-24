// Author: Nahid Hasan Rayan (NHR)
// Cases and appointments. All state changes run inside the private SQL functions from migration 0008,
// which decide who the actor is and what they may do. This module only shapes requests and responses.
import { FEATURES } from '@/lib/features'
import { ApiError } from './errors'
import { sql } from './sql'
import type {
  AppointmentActionRequest, AppointmentBookRequest, CaseAssignRequest, CaseMessageRequest, CaseOpenRequest,
  CaseTransitionRequest, StaffMessageRequest,
} from '@payung/contract'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The id that follows a path segment, checked as a UUID. A bad id is a 404, not a 400, so ids cannot be probed. */
export function pathId(url: URL, after: string): string {
  const parts = url.pathname.split('/').filter(Boolean)
  const id = parts[parts.indexOf(after) + 1]
  if (!id || !UUID.test(id)) throw new ApiError('NOT_FOUND', 'Not found.')
  return id
}

const CONFLICT = new Set(['VERSION_CONFLICT', 'SLOT_FULL', 'SLOT_UNAVAILABLE', 'ALREADY_BOOKED', 'BAD_TRANSITION', 'CASE_CLOSED', 'NOT_STARTED', 'TOO_LATE'])
const MESSAGES: Record<string, string> = {
  VERSION_CONFLICT: 'This record changed. Reload and try again.',
  SLOT_FULL: 'That time has just been taken. Choose another.',
  SLOT_UNAVAILABLE: 'That time can no longer be booked. Choose another.',
  ALREADY_BOOKED: 'You already hold that time.',
  BAD_TRANSITION: 'That change is not allowed from the current status.',
  CASE_CLOSED: 'This case is closed.',
  NOT_STARTED: 'The appointment has not started yet.',
  TOO_LATE: 'It is too late to cancel online. Contact the office.',
  TOO_MANY_ACTIVE: 'You already have three active appointment requests.',
  TOO_MANY_CASES: 'Too many new requests today. Try again tomorrow.',
}

/** Turns a RAISE from the SQL functions into the API error shape. studentSide hides existence behind 404. */
export function mapDbError(e: unknown, studentSide = false): never {
  const err = e as { code?: string; message?: string }
  const msg = String(err?.message ?? '')
  if (err?.code === '23505') throw new ApiError('CONFLICT', 'That request already exists.')
  if (err?.code !== 'P0001') throw e
  if (msg === 'FORBIDDEN') throw studentSide ? new ApiError('NOT_FOUND', 'Not found.') : new ApiError('FORBIDDEN', 'Not allowed.')
  if (msg === 'ACCOUNT_DISABLED') throw new ApiError('FORBIDDEN', 'This account is disabled.')
  if (msg === 'NOT_FOUND' || msg === 'SLOT_NOT_FOUND' || msg === 'TYPE_NOT_FOUND') throw new ApiError('NOT_FOUND', 'Not found.')
  if (msg === 'TOO_MANY_ACTIVE' || msg === 'TOO_MANY_CASES') throw new ApiError('RATE_LIMITED', MESSAGES[msg]!)
  if (CONFLICT.has(msg)) throw new ApiError('CONFLICT', MESSAGES[msg]!, { reason: msg })
  if (['ASSIGNEE_OUT_OF_SCOPE', 'BAD_ACTION', 'BAD_VISIBILITY', 'BAD_CASE_TYPE', 'IDEMPOTENCY_KEY_REQUIRED'].includes(msg)) throw new ApiError('VALIDATION', 'Request is not valid.', { reason: msg })
  throw e
}

async function run<T>(studentSide: boolean, fn: () => Promise<T>): Promise<T> {
  try { return await fn() } catch (e) { return mapDbError(e, studentSide) }
}

// ---------------------------------------------------------------- student side

/** Bookable types. Office visits (utm_staff) are left out while FEATURES.officeVisits is off. */
export const listAppointmentTypes = () => sql()`
  select id, destination_role as "destinationRole", office_id as "officeId", title, duration_min as "durationMin"
  from public.appointment_types where active and (${FEATURES.officeVisits} or destination_role <> 'utm_staff')
  order by destination_role, title`

/** Open slots only, with places left. Staff names are never exposed. */
export const listOpenSlots = (typeId: string) => sql()`
  select s.id, s.starts_at as "startsAt", s.ends_at as "endsAt", s.capacity - s.reserved_count as "placesLeft"
  from public.appointment_slots s join public.appointment_types t on t.id = s.appointment_type_id
  where s.appointment_type_id = ${typeId} and t.active and s.status = 'open'
    and s.reserved_count < s.capacity and s.starts_at >= now() + make_interval(mins => t.lead_time_min)
  order by s.starts_at limit 40`

export async function bookAppointment(studentId: string, b: AppointmentBookRequest) {
  return run(true, async () => {
    if (!FEATURES.officeVisits) {
      const [t] = await sql()<{ role: string }[]>`select destination_role as role from public.appointment_types where id = ${b.appointmentTypeId}`
      if (t?.role === 'utm_staff') throw new ApiError('FORBIDDEN', 'Booking UTM International visits through Payung is not available. Check the walk-in hours on the Offices page.')
    }
    const [r] = await sql()<{ out_appointment_id: string; out_case_id: string; out_public_ref: string; out_status: 'requested'; out_replayed: boolean }[]>`
      select * from private.book_appointment(${studentId}, ${b.appointmentTypeId}, ${b.slotId}, ${b.topic}, ${b.summary ?? null}, ${b.idempotencyKey})`
    return { appointmentId: r!.out_appointment_id, caseId: r!.out_case_id, ref: r!.out_public_ref, status: r!.out_status, replayed: r!.out_replayed }
  })
}

export const listMyAppointments = (studentId: string) => sql()`
  select a.id, c.public_ref as ref, a.status, a.version, a.topic, a.appointment_type_id as "appointmentTypeId", t.title as "typeTitle",
         s.starts_at as "startsAt", s.ends_at as "endsAt", a.requested_at as "requestedAt", a.confirmed_at as "confirmedAt"
  from public.appointments a
  join public.cases c on c.id = a.case_id
  join public.appointment_types t on t.id = a.appointment_type_id
  left join public.appointment_slots s on s.id = a.slot_id
  where a.student_id = ${studentId} order by a.created_at desc limit 50`

export async function transitionAppointment(actorId: string, id: string, a: { action: AppointmentActionRequest['action']; expectedVersion: number; reason?: string; newSlotId?: string }, studentSide: boolean) {
  return run(studentSide, async () => {
    const [r] = await sql()<{ out_status: string; out_version: number }[]>`
      select * from private.transition_appointment(${actorId}, ${id}, ${a.action}, ${a.expectedVersion}, ${a.reason ?? null}, ${a.newSlotId ?? null})`
    return { status: r!.out_status, version: r!.out_version }
  })
}

export async function openCase(studentId: string, b: CaseOpenRequest) {
  return run(true, async () => {
    const owner = b.type === 'complaint' ? 'utm_staff' : (b.routeTo ?? 'utm_staff')
    const [r] = await sql()<{ out_case_id: string; out_public_ref: string; out_replayed: boolean }[]>`
      select * from private.open_case(${studentId}, ${b.type}, ${b.category ?? null}, ${b.subject}, ${b.body}, ${owner}, ${null}, ${b.idempotencyKey})`
    return { caseId: r!.out_case_id, ref: r!.out_public_ref, replayed: r!.out_replayed }
  })
}

export const listMyCases = (studentId: string) => sql()`
  select id, public_ref as ref, case_type as type, subject, status, created_at as "createdAt", updated_at as "updatedAt"
  from public.cases where student_id = ${studentId} order by updated_at desc limit 50`

/** The student's own case with student-visible events and messages only. Another student's id answers 404. */
export async function getMyCase(studentId: string, caseId: string) {
  const [c] = await sql()`
    select id, public_ref as ref, case_type as type, category, subject, status, version, created_at as "createdAt", updated_at as "updatedAt", closed_at as "closedAt"
    from public.cases where id = ${caseId} and student_id = ${studentId}`
  if (!c) throw new ApiError('NOT_FOUND', 'Not found.')
  const [events, messages] = await Promise.all([
    sql()`select event_type as "eventType", from_status as "from", to_status as "to", reason, actor_role as "actorRole", created_at as "at"
          from public.case_events where case_id = ${caseId} and visibility = 'student' order by id`,
    sql()`select id, sender_role as "senderRole", body, created_at as "at" from public.case_messages where case_id = ${caseId} and visibility = 'student' order by created_at`,
  ])
  return { ...c, events, messages }
}

export const addStudentMessage = (studentId: string, caseId: string, b: CaseMessageRequest) =>
  run(true, async () => {
    const [r] = await sql()<{ id: string }[]>`select private.add_case_message(${studentId}, ${caseId}, ${b.body}, 'student') as id`
    return { id: r!.id }
  })

// ------------------------------------------------------------------ staff side

type Cursor = { at: string; id: string }
const encodeCursor = (c: Cursor) => Buffer.from(`${c.at}|${c.id}`).toString('base64url')
export function decodeCursor(raw: string | null): Cursor | null {
  if (!raw) return null
  const [at, id] = Buffer.from(raw, 'base64url').toString().split('|')
  if (!at || !id || !UUID.test(id) || Number.isNaN(Date.parse(at))) throw new ApiError('VALIDATION', 'Cursor is not valid.')
  return { at, id }
}

/** Cases this actor may act on, oldest first. Scope is decided by private.case_actor for each row, not by the route. */
export async function staffQueue(actorId: string, opts: { status: string | null; cursor: Cursor | null; limit: number }) {
  const rows = await sql()<{ id: string; ref: string; type: string; category: string | null; subject: string; status: string; priority: string; sensitivity: string; ownerRole: string; ownerUserId: string | null; officeId: string | null; version: number; createdAt: Date; studentName: string | null; studentMatric: string | null }[]>`
    select c.id, c.public_ref as ref, c.case_type as type, c.category, c.subject, c.status, c.priority, c.sensitivity,
           c.owner_role as "ownerRole", c.owner_user_id as "ownerUserId", c.office_id as "officeId", c.version, c.created_at as "createdAt",
           p.display_name as "studentName", p.matric_no as "studentMatric"
    from public.cases c left join public.profiles p on p.id = c.student_id
    where private.case_actor(${actorId}, c.id) in ('staff', 'admin')
      and (${opts.status}::text is null or c.status = ${opts.status})
      and (${opts.cursor?.at ?? null}::timestamptz is null or (c.created_at, c.id) > (${opts.cursor?.at ?? null}::timestamptz, ${opts.cursor?.id ?? null}::uuid))
    order by c.created_at, c.id limit ${opts.limit + 1}`
  const page = rows.slice(0, opts.limit)
  const last = page[page.length - 1]
  return { items: page, nextCursor: rows.length > opts.limit && last ? encodeCursor({ at: new Date(last.createdAt).toISOString(), id: last.id }) : null }
}

/** Full case for staff. Internal events and notes included. Student context is the minimum needed to serve them at the counter: name and matric number, no email, no documents. */
export async function getStaffCase(actorId: string, caseId: string) {
  const [cap] = await sql()<{ cap: string | null }[]>`select private.case_actor(${actorId}, ${caseId}) as cap`
  if (!cap?.cap || cap.cap === 'student') throw new ApiError('NOT_FOUND', 'Not found.')
  const [c] = await sql()`
    select c.id, c.public_ref as ref, c.case_type as type, c.category, c.subject, c.status, c.priority, c.sensitivity,
           c.owner_role as "ownerRole", c.owner_user_id as "ownerUserId", c.office_id as "officeId", c.version,
           c.created_at as "createdAt", c.updated_at as "updatedAt", c.closed_at as "closedAt",
           jsonb_build_object('name', p.display_name, 'matric', p.matric_no, 'locale', p.locale, 'campus', p.campus, 'faculty', p.faculty, 'programmeLevel', p.programme_level) as student
    from public.cases c left join public.profiles p on p.id = c.student_id where c.id = ${caseId}`
  const [events, messages] = await Promise.all([
    sql()`select event_type as "eventType", from_status as "from", to_status as "to", reason, actor_role as "actorRole", visibility, created_at as "at" from public.case_events where case_id = ${caseId} order by id`,
    sql()`select id, sender_role as "senderRole", body, visibility, created_at as "at" from public.case_messages where case_id = ${caseId} order by created_at`,
  ])
  // Reading a restricted case, or any case as admin, leaves an audit row.
  if (cap.cap === 'admin' || (c as { sensitivity?: string } | undefined)?.sensitivity === 'restricted') {
    await sql()`select private.write_audit(${actorId}, 'case.view', ${caseId}, ${sql().json({ capacity: cap.cap })})`
  }
  return { ...c, capacity: cap.cap, events, messages }
}

export const staffTransitionCase = (actorId: string, caseId: string, b: CaseTransitionRequest) =>
  run(false, async () => {
    const [r] = await sql()<{ v: number }[]>`select private.transition_case(${actorId}, ${caseId}, ${b.to}, ${b.reason ?? null}, ${b.expectedVersion}) as v`
    return { status: b.to, version: r!.v }
  })

export const staffAssignCase = (actorId: string, caseId: string, b: CaseAssignRequest) =>
  run(false, async () => {
    const [r] = await sql()<{ v: number }[]>`select private.assign_case(${actorId}, ${caseId}, ${b.assigneeId}, ${b.expectedVersion}) as v`
    return { ownerUserId: b.assigneeId, version: r!.v }
  })

export const staffAddMessage = (actorId: string, caseId: string, b: StaffMessageRequest) =>
  run(false, async () => {
    const [r] = await sql()<{ id: string }[]>`select private.add_case_message(${actorId}, ${caseId}, ${b.body}, ${b.visibility}) as id`
    return { id: r!.id }
  })

/** Appointments in the actor's scope. Scope is the appointment type's role and office, checked in SQL. */
export const staffAppointments = (actorId: string, status: string | null) => sql()`
  select a.id, a.case_id as "caseId", c.public_ref as ref, a.status, a.version, a.topic, a.summary, t.title as "typeTitle",
         s.starts_at as "startsAt", s.ends_at as "endsAt", a.requested_at as "requestedAt", a.confirmed_at as "confirmedAt"
  from public.appointments a
  join public.appointment_types t on t.id = a.appointment_type_id
  join public.cases c on c.id = a.case_id
  left join public.appointment_slots s on s.id = a.slot_id
  where (private.is_admin_user(${actorId}) or private.staff_in_scope(${actorId}, t.destination_role, t.office_id))
    and (${status}::text is null or a.status = ${status})
  order by coalesce(s.starts_at, a.requested_at) limit 100`
