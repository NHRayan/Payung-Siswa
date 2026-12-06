// Author: Nahid Hasan Rayan (NHR)
// Staff availability (slots) and admin team management. Scope is checked in SQL on every call.
import { z } from 'zod'
import { sql } from './sql'
import { ApiError } from './errors'
import { normaliseEmail } from './session'

export const SlotsRequestSchema = z.object({
  appointmentTypeId: z.string().min(1).max(64),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  days: z.number().int().min(1).max(14),
  times: z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)).min(1).max(16),
  capacity: z.number().int().min(1).max(10),
}).strict()
export type SlotsRequest = z.infer<typeof SlotsRequestSchema>

export const RoleRequestSchema = z.object({
  email: z.string().trim().email().max(254),
  role: z.enum(['utm_staff', 'iss', 'admin']),
  officeId: z.string().max(64).nullable().optional(),
  displayName: z.string().trim().max(80).optional(),
  reason: z.string().trim().min(3).max(300),
}).strict()
export type RoleRequest = z.infer<typeof RoleRequestSchema>

export const RevokeRequestSchema = z.object({ userId: z.string().uuid(), role: z.enum(['utm_staff', 'iss', 'admin']), reason: z.string().trim().min(3).max(300) }).strict()
export type RevokeRequest = z.infer<typeof RevokeRequestSchema>

const inScope = (actor: string) => sql()`(private.is_admin_user(${actor}) or private.staff_in_scope(${actor}, t.destination_role, t.office_id))`

/** Appointment types this person may publish times for, with the next 14 days of slots. */
export async function listAvailability(actor: string) {
  const types = await sql()`select t.id, t.title, t.duration_min as "durationMin", t.destination_role as role from public.appointment_types t where t.active and ${inScope(actor)} order by t.title`
  const slots = await sql()`
    select s.id, s.appointment_type_id as "typeId", s.starts_at as "startsAt", s.ends_at as "endsAt", s.capacity, s.reserved_count as reserved, s.status
    from public.appointment_slots s join public.appointment_types t on t.id = s.appointment_type_id
    where s.starts_at >= now() and s.starts_at < now() + interval '15 days' and ${inScope(actor)}
    order by s.starts_at limit 300`
  return { types, slots }
}

export async function createSlots(actor: string, b: SlotsRequest) {
  const [t] = await sql()`select t.id from public.appointment_types t where t.id = ${b.appointmentTypeId} and t.active and ${inScope(actor)}`
  if (!t) throw new ApiError('FORBIDDEN', 'You cannot publish times for this service.')
  const [r] = await sql()<{ n: number }[]>`select private.generate_slots(${b.appointmentTypeId}, ${actor}::uuid, ${b.from}::date, ${b.days}, ${b.times}::time[], ${b.capacity}) as n`
  await sql()`select private.write_audit(${actor}, 'slots.create', ${b.appointmentTypeId}, ${sql().json({ from: b.from, days: b.days, times: b.times, created: r?.n ?? 0 })})`
  return { created: r?.n ?? 0 }
}

/** Removes an unbooked future time. Booked times stay; the office declines or reschedules those visits. */
export async function removeSlot(actor: string, slotId: string) {
  const rows = await sql()`
    delete from public.appointment_slots s using public.appointment_types t
    where s.id = ${slotId} and t.id = s.appointment_type_id and s.reserved_count = 0 and s.starts_at > now() and ${inScope(actor)}
    returning s.id`
  if (rows.length === 0) throw new ApiError('CONFLICT', 'This time is booked, already past, or not yours to remove.')
  return { removed: true }
}

export async function listTeam() {
  return sql()`
    select u.id as "userId", u.email, r.role, r.office_id as "officeId", r.display_name as "displayName", r.granted_at as "grantedAt"
    from public.staff_roles r join auth.users u on u.id = r.user_id where r.status = 'active'
    union all
    select u.id, u.email, 'admin', null, null, a.created_at from public.admins a join auth.users u on u.id = a.user_id
    order by 2`
}

export async function grantRole(admin: string, b: RoleRequest) {
  const [u] = await sql()<{ id: string }[]>`select id from auth.users where lower(email) = ${normaliseEmail(b.email)}`
  if (!u) throw new ApiError('NOT_FOUND', 'No account uses that email. Ask the person to create a Payung account first.')
  if (b.role === 'admin') {
    await sql()`insert into public.admins (user_id) values (${u.id}) on conflict do nothing`
  } else {
    await sql()`
      insert into public.staff_roles (user_id, role, office_id, display_name, status, granted_by, granted_at, revoked_at, reason)
      values (${u.id}, ${b.role}, ${b.officeId ?? null}, ${b.displayName ?? null}, 'active', ${admin}, now(), null, ${b.reason})
      on conflict (user_id, role) do update set office_id = excluded.office_id, display_name = excluded.display_name, status = 'active',
        granted_by = excluded.granted_by, granted_at = now(), revoked_at = null, reason = excluded.reason`
  }
  await sql()`select private.write_audit(${admin}, 'role.grant', ${u.id}, ${sql().json({ role: b.role, officeId: b.officeId ?? null, reason: b.reason })})`
  return { userId: u.id }
}

export async function revokeRole(admin: string, b: RevokeRequest) {
  if (b.role === 'admin') {
    if (b.userId === admin) throw new ApiError('CONFLICT', 'You cannot remove your own admin access.')
    await sql()`delete from public.admins where user_id = ${b.userId}`
  } else {
    await sql()`update public.staff_roles set status = 'revoked', revoked_at = now(), reason = ${b.reason} where user_id = ${b.userId} and role = ${b.role}`
  }
  await sql()`select private.write_audit(${admin}, 'role.revoke', ${b.userId}, ${sql().json({ role: b.role, reason: b.reason })})`
  return { revoked: true }
}

export const listOffices = () => sql()`select id, coalesce(name->>'en', id) as name from public.offices order by 2`

// ---------------------------------------------------------------------------
// Password resets. Payung sends no email, so an admin sets a temporary password after checking
// it is really the student (for example, a message from their account email). The password is
// shown to the admin once and never stored or logged; the audit row records who, whom and why.

export const ResetPasswordSchema = z.object({ email: z.string().trim().email().max(254), reason: z.string().trim().min(3).max(300) }).strict()
export type ResetPasswordRequest = z.infer<typeof ResetPasswordSchema>

/** 12 characters from an alphabet without look-alikes, always with letters and digits. */
export function temporaryPassword(rand: (n: number) => Uint8Array = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n))): string {
  const letters = 'abcdefghjkmnpqrstuvwxyz'
  const digits = '23456789'
  const all = letters + digits
  const b = rand(12)
  const chars = Array.from(b, (x) => all[x % all.length]!)
  chars[3] = digits[b[3]! % digits.length]!
  chars[8] = letters[b[8]! % letters.length]!
  return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8).join('')}`
}

type UpdateUser = (id: string, attrs: { password: string }) => Promise<{ error: { message?: string } | null }>

export async function resetPassword(admin: string, b: ResetPasswordRequest, update: UpdateUser): Promise<{ temporaryPassword: string; email: string }> {
  const email = normaliseEmail(b.email)
  const [u] = await sql()<{ id: string }[]>`select id from auth.users where lower(email) = ${email}`
  if (!u) throw new ApiError('NOT_FOUND', 'No account uses that email.')
  if (u.id === admin) throw new ApiError('CONFLICT', 'Change your own password in Settings instead.')
  const [isAdmin] = await sql()<{ x: number }[]>`select 1 as x from public.admins where user_id = ${u.id}`
  if (isAdmin) throw new ApiError('FORBIDDEN', 'Admin passwords cannot be reset here. Remove admin access first.')
  const password = temporaryPassword()
  const { error } = await update(u.id, { password })
  if (error) {
    console.error(JSON.stringify({ level: 'error', route: 'admin.team.password', msg: 'update failed' }))
    throw new ApiError('INTERNAL', 'The password could not be changed. Try again.')
  }
  await sql()`select private.write_audit(${admin}, 'password.reset', ${u.id}, ${sql().json({ reason: b.reason })})`
  return { temporaryPassword: password, email }
}
