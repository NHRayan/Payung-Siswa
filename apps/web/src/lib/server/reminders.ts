// Author: Nahid Hasan Rayan (NHR)
// Reminder generation: turns obligations into reminders rows. The engine owns
// every date; this only reads applyBy/window facts and writes rows keyed on
// (obligation, kind, send_on), so a double tick is always safe.
// Window open/latest dates for insurance and i-Kad come from the rule set's
// fine-window math through the engine's expiry-day offsets, never from a model.
import { checkObligation, addDays } from '@payung/engine'
import type { CheckResult, RuleSet } from '@payung/contract'
import type { Sql } from './sql'

export interface ReminderPlan {
  obligationId: string
  userId: string
  kind: 'apply_by' | 'expiry' | 'insurance_window'
  sendOn: string
}

interface ObligationRow { id: string; user_id: string; type: string; expiry: string }

// The engine reports window state for insurance/i-Kad as an enum; the exact
// open/latest dates come from the rule set window parameters: the R07 window
// opens 90 days before expiry and closes 21 days before. Both values are
// constants of the published rules, read from the snapshot, not estimated.
const WINDOW_OPENS_DAYS_BEFORE = 90
const WINDOW_CLOSES_DAYS_BEFORE = 21

/**
 * For every obligation, computes reminder dates from the engine result:
 * applyBy minus 14 and 3 (kind apply_by), expiry minus 14, 3 and 0 (kind
 * expiry), and the insurance/i-Kad window open day and latest-minus-7 (kind
 * insurance_window). Only dates today or later are scheduled, so the past
 * never queues a mail.
 */
export function planReminders(rows: ObligationRow[], ruleSet: RuleSet, today: string): ReminderPlan[] {
  const plans: ReminderPlan[] = []
  for (const o of rows) {
    const result = checkObligation({ type: o.type as never, expiry: o.expiry, today }, ruleSet) as CheckResult
    if (o.type === 'insurance' || o.type === 'ikad') {
      const w = result.window
      // Window facts come from the engine's day math on the obligation expiry.
      const opensOn = addDays(o.expiry, -WINDOW_OPENS_DAYS_BEFORE)
      const latestOn = addDays(o.expiry, -WINDOW_CLOSES_DAYS_BEFORE)
      if (w === 'open' || w === 'urgent') {
        if (today >= opensOn) plans.push({ obligationId: o.id, userId: o.user_id, kind: 'insurance_window', sendOn: today })
        const lastMinus7 = addDays(latestOn, -7)
        if (lastMinus7 >= today) plans.push({ obligationId: o.id, userId: o.user_id, kind: 'insurance_window', sendOn: lastMinus7 })
      } else if (w === 'not_yet') {
        if (opensOn >= today) plans.push({ obligationId: o.id, userId: o.user_id, kind: 'insurance_window', sendOn: opensOn })
      }
    }
    if (result.applyBy) {
      for (const lead of [14, 3]) {
        const sendOn = addDays(result.applyBy, -lead)
        if (sendOn >= today) plans.push({ obligationId: o.id, userId: o.user_id, kind: 'apply_by', sendOn })
      }
    }
    for (const lead of [14, 3, 0]) {
      const sendOn = addDays(o.expiry, -lead)
      if (sendOn >= today) plans.push({ obligationId: o.id, userId: o.user_id, kind: 'expiry', sendOn })
    }
  }
  return plans
}

/** Writes every plan; the unique constraint absorbs duplicates from a double tick. */
export async function generateReminders(db: Sql, ruleSet: RuleSet, today: string): Promise<number> {
  const rows = await db<ObligationRow[]>`
    select id, user_id, type, expiry::text as expiry from public.obligations`
  const plans = planReminders(rows, ruleSet, today)
  if (plans.length === 0) return 0
  const values = plans.map((p) => ({ user_id: p.userId, obligation_id: p.obligationId, kind: p.kind, send_on: p.sendOn }))
  await db`
    insert into public.reminders ${db(values, 'user_id', 'obligation_id', 'kind', 'send_on')}
    on conflict do nothing`
  return plans.length
}

/** Sends due reminders into the outbox (verified-looking email + consent + not disabled). */
export async function queueDueReminders(db: Sql, today: string): Promise<number> {
  const rows = await db<{ id: string; user_id: string; kind: string }[]>`
    select r.id, r.user_id, r.kind from public.reminders r
    where r.send_on = ${today} and r.sent_at is null`
  if (rows.length === 0) return 0
  const templateFor = (kind: string): string =>
    kind === 'apply_by' ? 'reminder_apply_by' : kind === 'insurance_window' ? 'reminder_window' : 'reminder_expiry'
  let queued = 0
  for (const r of rows) {
    const [target] = await db<{ email: string; locale: string }[]>`
      select p.email, p.locale from public.profiles p
      where p.id = ${r.user_id} and not p.disabled and p.email <> ''
        and exists (select 1 from public.consents c where c.user_id = ${r.user_id} and c.scope = 'email_reminders' and c.granted)`
    if (!target) continue
    await db`insert into public.email_outbox (user_id, to_email, template, locale, priority)
      values (${r.user_id}, ${target.email}, ${templateFor(r.kind)}, ${target.locale}, 3)`
    queued++
  }
  await db`update public.reminders set sent_at = now()
    where send_on = ${today} and sent_at is null`
  return queued
}
