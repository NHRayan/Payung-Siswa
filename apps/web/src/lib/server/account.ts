// Author: Nahid Hasan Rayan (NHR)
// Profile read/write and consent upserts for GET/PUT /me and POST /consents.
// The route pipeline guards origin, auth, maintenance and rate limits; this
// module only touches the whitelisted profile columns and the consents table.
import type { Sql } from './sql'
import { ApiError } from './errors'
import type { MeProfile, MeUpdate, ConsentsState, ConsentsUpsertRequest } from '@payung/contract'

interface ProfileRow {
  id: string
  email: string
  locale: string
  campus: string | null
  faculty: string | null
  programme_level: string | null
  intake: string | null
  share_with_office: boolean
  reminder_prefs: Record<string, unknown> | null
  privacy_version: string | null
  disabled: boolean
  created_at: Date
  updated_at: Date
}

const toProfile = (r: ProfileRow): MeProfile => ({
  id: r.id,
  email: r.email,
  locale: r.locale as MeProfile['locale'],
  campus: (r.campus as MeProfile['campus']) ?? null,
  faculty: r.faculty,
  programmeLevel: (r.programme_level as MeProfile['programmeLevel']) ?? null,
  intake: r.intake,
  shareWithOffice: r.share_with_office,
  reminderPrefs: (r.reminder_prefs ?? {}) as MeProfile['reminderPrefs'],
  privacyVersion: r.privacy_version,
  createdAt: r.created_at.toISOString(),
  updatedAt: r.updated_at.toISOString(),
})

async function selectProfile(db: Sql, userId: string): Promise<ProfileRow | null> {
  const [row] = await db<ProfileRow[]>`
    select id, email, locale, campus, faculty, programme_level, intake, share_with_office,
           reminder_prefs, privacy_version, disabled, created_at, updated_at
    from public.profiles where id = ${userId}`
  return row ?? null
}

async function selectConsents(db: Sql, userId: string): Promise<ConsentsState> {
  const [profile] = await db<{ privacy_version: string | null }[]>`
    select privacy_version from public.profiles where id = ${userId}`
  const rows = await db<{ scope: string }[]>`
    select scope from public.consents where user_id = ${userId} and granted order by scope`
  return { privacyVersion: profile?.privacy_version ?? null, scopes: rows.map((r) => r.scope as ConsentsState['scopes'][number]) }
}

/** Profile plus granted consents in one shape the account screen renders directly. */
export async function getAccount(db: Sql, userId: string): Promise<{ profile: MeProfile; consents: ConsentsState }> {
  const profile = await selectProfile(db, userId)
  if (!profile) throw new ApiError('NOT_FOUND', 'Profile not found.')
  return { profile: toProfile(profile), consents: await selectConsents(db, userId) }
}

/**
 * Updates only the whitelisted columns. The full column list is written every
 * time (merged over the current row) so the statement is static SQL, never
 * assembled from strings. Disabled profiles are refused explicitly because the
 * server connection runs as the table owner and bypasses the RLS policy.
 */
export async function updateProfile(db: Sql, userId: string, update: MeUpdate): Promise<MeProfile> {
  const current = await selectProfile(db, userId)
  if (!current) throw new ApiError('NOT_FOUND', 'Profile not found.')
  if (current.disabled) throw new ApiError('FORBIDDEN', 'This account is disabled.')
  const locale = update.locale ?? current.locale
  const campus = update.campus !== undefined ? update.campus : (current.campus as MeProfile['campus'])
  const faculty = update.faculty !== undefined ? update.faculty : current.faculty
  const programmeLevel = update.programmeLevel !== undefined ? update.programmeLevel : (current.programme_level as MeProfile['programmeLevel'])
  const intake = update.intake !== undefined ? update.intake : current.intake
  const shareWithOffice = update.shareWithOffice ?? current.share_with_office
  const reminderPrefs = update.reminderPrefs ?? current.reminder_prefs ?? {}
  const [row] = await db<ProfileRow[]>`
    update public.profiles set
      locale = ${locale}, campus = ${campus}, faculty = ${faculty}, programme_level = ${programmeLevel},
      intake = ${intake}, share_with_office = ${shareWithOffice}, reminder_prefs = ${db.json(reminderPrefs as never)}
    where id = ${userId}
    returning id, email, locale, campus, faculty, programme_level, intake, share_with_office,
              reminder_prefs, privacy_version, disabled, created_at, updated_at`
  if (!row) throw new ApiError('NOT_FOUND', 'Profile not found.')
  return toProfile(row)
}

/**
 * Upserts one row per scope and stamps the accepted privacy version on the
 * profile so a future version bump re-opens the consent sheet. Idempotent:
 * the same body twice leaves the same rows.
 */
export async function upsertConsents(db: Sql, userId: string, req: ConsentsUpsertRequest): Promise<ConsentsState> {
  const profile = await selectProfile(db, userId)
  if (!profile) throw new ApiError('NOT_FOUND', 'Profile not found.')
  if (profile.disabled) throw new ApiError('FORBIDDEN', 'This account is disabled.')
  if (req.scopes.length > 0) {
    const rows = req.scopes.map((s) => ({ user_id: userId, scope: s.scope, granted: s.granted, version: req.privacyVersion }))
    await db`
      insert into public.consents ${db(rows, 'user_id', 'scope', 'granted', 'version')}
      on conflict (user_id, scope) do update set granted = excluded.granted, version = excluded.version`
  }
  await db`update public.profiles set privacy_version = ${req.privacyVersion} where id = ${userId}`
  return selectConsents(db, userId)
}
