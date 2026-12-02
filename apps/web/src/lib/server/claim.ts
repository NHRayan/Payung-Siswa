// Author: Nahid Hasan Rayan (NHR)
// Local-data claim: merges a device's obligations and journeys into the account.
// Every item runs inside its own savepoint so one bad row cannot roll back the others.
import type { SyncClaimRequest, SyncClaimResponse } from '@payung/contract'
import { SYNC_SCHEMA_VERSION } from '@payung/contract'
import type { Sql } from './sql'

interface ObligationRow { id: string; type: string; expiry: string; label: string | null; updated_at: Date }

const iso = (d: Date | string): string => (d instanceof Date ? d.toISOString() : new Date(d).toISOString())

/** A database error the caller mapped to a skipped item. */
export class ItemSkipped extends Error {
  constructor(public readonly reason: string) {
    super(reason)
  }
}

function mapSkip(e: unknown): ItemSkipped {
  const msg = e instanceof Error ? e.message : String(e)
  if (/LIMIT_REACHED|obligation limit/i.test(msg)) return new ItemSkipped('LIMIT_REACHED')
  if (/expiry|type|journey|steps|constraint/i.test(msg)) return new ItemSkipped('INVALID')
  return new ItemSkipped('ERROR')
}

async function findMatch(db: Sql, userId: string, item: SyncClaimRequest['items'][number]): Promise<ObligationRow | null> {
  const [row] = await db<ObligationRow[]>`
    select id, type, expiry, label, updated_at from public.obligations
    where user_id = ${userId} and type = ${item.type} and expiry = ${item.expiry}
      and coalesce(label, '') = coalesce(${item.label ?? null}, '')
    limit 1`
  return row ?? null
}

async function insertObligation(db: Sql, userId: string, item: SyncClaimRequest['items'][number]): Promise<string> {
  const [row] = await db<{ id: string }[]>`
    insert into public.obligations (user_id, type, expiry, label)
    values (${userId}, ${item.type}, ${item.expiry}, ${item.label ?? null})
    returning id`
  if (!row) throw new ItemSkipped('ERROR')
  return row.id
}

/**
 * Merge one item inside a savepoint. Match on (type, expiry, label). Insert when
 * missing. When the incoming updatedAt is newer, refresh the row and upsert the
 * journey; an older or equal timestamp leaves the row unchanged. Any database
 * error rolls back to the savepoint and becomes a skipped item with a reason.
 */
export async function claimItem(db: Sql, userId: string, item: SyncClaimRequest['items'][number], index: number): Promise<SyncClaimResponse['changes'][number]> {
  await db`savepoint claim_item`
  try {
    const match = await findMatch(db, userId, item)
    if (!match) {
      const id = await insertObligation(db, userId, item)
      if (item.journey) await upsertJourney(db, userId, id, item.journey)
      return { index, action: 'created', obligationId: id }
    }
    if (new Date(item.updatedAt).getTime() <= new Date(match.updated_at).getTime()) {
      return { index, action: 'unchanged', obligationId: match.id }
    }
    await db`update public.obligations set type = ${item.type}, expiry = ${item.expiry}, label = ${item.label ?? null}
      where id = ${match.id}`
    if (item.journey) await upsertJourney(db, userId, match.id, item.journey)
    return { index, action: 'updated', obligationId: match.id }
  } catch (e) {
    await db`rollback to savepoint claim_item`
    // The savepoint already undid the item's work, so only reporting remains.
    const skipped = e instanceof ItemSkipped ? e : mapSkip(e)
    return { index, action: 'skipped', obligationId: null, reason: skipped.reason }
  } finally {
    // After a rollback the savepoint no longer exists; releasing is best effort.
    await db`release savepoint claim_item`.catch(() => {})
  }
}

async function upsertJourney(db: Sql, userId: string, obligationId: string, journey: NonNullable<SyncClaimRequest['items'][number]['journey']>): Promise<void> {
  await db`
    insert into public.journeys (obligation_id, user_id, emgs_percent, steps)
    values (${obligationId}, ${userId}, ${journey.emgsPercent ?? null}, ${db.json(journey.steps as never)})
    on conflict (obligation_id) do update
      set emgs_percent = excluded.emgs_percent, steps = excluded.steps`
}

/** Claim a whole batch. Items are independent; the response reports every index. */
export async function claimAll(db: Sql, userId: string, req: SyncClaimRequest): Promise<SyncClaimResponse> {
  const changes = []
  for (const [index, item] of req.items.entries()) {
    changes.push(await claimItem(db, userId, item, index))
  }
  return { changes }
}

export { SYNC_SCHEMA_VERSION }
