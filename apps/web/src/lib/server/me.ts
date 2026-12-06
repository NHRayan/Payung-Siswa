// Author: Nahid Hasan Rayan (NHR)
// Account data assembly for /me/export and the deletion flow. Nothing here keeps
// state; the routes stream the result out and the caller decides the format.
import type { Sql } from './sql'

export interface ExportBundle {
  exportedAt: string
  profile: Record<string, unknown> | null
  consents: Array<Record<string, unknown>>
  obligations: Array<Record<string, unknown>>
  journeys: Array<Record<string, unknown>>
  reminders: Array<Record<string, unknown>>
  kitProgress: Array<Record<string, unknown>>
  problemReports: Array<Record<string, unknown>>
  outbox: Array<Record<string, unknown>>
  nhrMemory: Array<Record<string, unknown>>
}

const iso = (rows: Array<Record<string, unknown>>): Array<Record<string, unknown>> =>
  rows.map((r) => {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(r)) {
      out[k === 'user_id' ? 'userId' : k === 'obligation_id' ? 'obligationId' : k === 'guide_id' ? 'guideId' : k === 'step_key' ? 'stepKey'
        : k === 'created_at' ? 'createdAt' : k === 'updated_at' ? 'updatedAt' : k === 'sent_at' ? 'sentAt' : k === 'done_at' ? 'doneAt'
        : k === 'send_on' ? 'sendOn' : k === 'to_email' ? 'toEmail' : k === 'reply_requested' ? 'replyRequested' : k] = v instanceof Date ? v.toISOString() : v
    }
    return out
  })

/** Every row the database holds about one user. Called by /me/export. */
export async function buildExport(db: Sql, userId: string): Promise<ExportBundle> {
  const [profile] = await db<Record<string, unknown>[]>`select * from public.profiles where id = ${userId}`
  const [consents, obligations, journeys, reminders, kitProgress, problemReports, outbox, nhrMemory] = await Promise.all([
    db<Record<string, unknown>[]>`select * from public.consents where user_id = ${userId} order by scope`,
    db<Record<string, unknown>[]>`select * from public.obligations where user_id = ${userId} order by created_at`,
    db<Record<string, unknown>[]>`select * from public.journeys where user_id = ${userId} order by updated_at desc`,
    db<Record<string, unknown>[]>`select * from public.reminders where user_id = ${userId} order by send_on`,
    db<Record<string, unknown>[]>`select * from public.kit_progress where user_id = ${userId} order by guide_id, step_key`,
    db<Record<string, unknown>[]>`select * from public.problem_reports where user_id = ${userId} order by created_at`,
    db<Record<string, unknown>[]>`select id, to_email, template, locale, priority, status, created_at, sent_at
      from public.email_outbox where user_id = ${userId} order by created_at`,
    db<Record<string, unknown>[]>`select topics, goals, turns, updated_at from public.nhr_memory where user_id = ${userId}`,
  ])
  return {
    exportedAt: new Date().toISOString(),
    profile: profile ? iso([profile])[0]! : null,
    consents: iso(consents),
    obligations: iso(obligations),
    journeys: iso(journeys),
    reminders: iso(reminders),
    kitProgress: iso(kitProgress),
    problemReports: iso(problemReports),
    outbox: iso(outbox),
    nhrMemory: iso(nhrMemory),
  }
}

/** Deletes rows, then the auth user, then writes one hashed audit row. Idempotent end to end. */
export interface DeleteResult {
  rowsDeleted: boolean
  authDeleted: boolean
}

export async function deleteAccount(db: Sql, userId: string, deleteUser: (uid: string) => Promise<void>, salt: string, audit: (action: string, target: string) => Promise<void>): Promise<DeleteResult> {
  await db`select private.delete_user_data(${userId})`
  try {
    await deleteUser(userId)
  } catch (e) {
    // A user already gone from auth is success, not an error.
    const msg = e instanceof Error ? e.message : String(e)
    if (!/not found|does not exist|user_not_found/i.test(msg)) throw e
  }
  const { createHash } = await import('node:crypto')
  const hash = createHash('sha256').update(userId + salt).digest('hex').slice(0, 16)
  await audit('user.delete', hash)
  return { rowsDeleted: true, authDeleted: true }
}
