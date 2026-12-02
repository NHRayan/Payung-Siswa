// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi } from 'vitest'
import { signUnsubscribe, verifyUnsubscribe, renderTemplate, sendOutbox, type SendResult } from '../email'
import { planReminders } from '../reminders'
import { SEED_RULESET } from '@payung/contract/seed'
import type { RuleSet } from '@payung/contract'

vi.mock('../env', () => ({ env: () => ({
  RATE_LIMIT_SALT: 'salt-salt-salt', SITE_URL: 'https://payung.example', BREVO_API_KEY: 'key',
  CRON_SECRET: 'a'.repeat(32), SUPABASE_URL: 'https://sup.example', SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service', ALLOWED_ORIGINS: 'https://payung.example', DATABASE_URL: 'x', DATABASE_SSL: 'false',
}) }))

const USER = '00000000-0000-0000-0000-00000000000a'

describe('unsubscribe tokens', () => {
  it('round-trips a valid token', () => {
    const now = 1_000_000_000_000
    const token = signUnsubscribe(USER, 'email_reminders', now)
    expect(verifyUnsubscribe(USER, 'email_reminders', token, now + 1000)).toBe(true)
  })
  it('rejects an expired token (30 days)', () => {
    const now = 1_000_000_000_000
    const token = signUnsubscribe(USER, 'email_reminders', now)
    expect(verifyUnsubscribe(USER, 'email_reminders', token, now + 31 * 24 * 3_600_000)).toBe(false)
  })
  it('rejects a token signed for a different scope or user', () => {
    const now = 1_000_000_000_000
    const token = signUnsubscribe(USER, 'email_reminders', now)
    expect(verifyUnsubscribe(USER, 'product_updates', token, now)).toBe(false)
    expect(verifyUnsubscribe('other-user', 'email_reminders', token, now)).toBe(false)
  })
  it('rejects garbage', () => {
    expect(verifyUnsubscribe(USER, 'email_reminders', 'x.y', Date.now())).toBe(false)
    expect(verifyUnsubscribe(USER, 'email_reminders', '', Date.now())).toBe(false)
  })
})

describe('templates', () => {
  it('renders every locale for every template and falls back to en', () => {
    for (const t of ['problem_received', 'problem_replied', 'reminder_apply_by', 'reminder_expiry', 'reminder_window', 'owner_digest'] as const) {
      for (const l of ['en', 'ms', 'zh-Hans', 'ar', 'zz']) {
        const rendered = renderTemplate(t, l)
        expect(rendered.subject.length).toBeGreaterThan(0)
        expect(rendered.text.length).toBeGreaterThan(0)
      }
    }
  })
  it('never puts a date or an amount in a subject', () => {
    for (const t of ['problem_received', 'problem_replied', 'reminder_apply_by', 'reminder_expiry', 'reminder_window'] as const) {
      for (const l of ['en', 'ms', 'zh-Hans', 'ar']) {
        expect(renderTemplate(t, l).subject).not.toMatch(/\d{4}|\d{2}[./-]\d|RM\d/)
      }
    }
  })
  it('marks Arabic as RTL', () => {
    expect(renderTemplate('problem_received', 'ar').html).toContain('dir="rtl"')
  })
  it('includes the unsubscribe link placeholder', () => {
    expect(renderTemplate('reminder_expiry', 'en').text).toContain('{unsubscribe}')
  })
})

describe('sendOutbox', () => {
  function makeDb(over: Record<string, unknown> = {}) {
    const calls: string[] = []
    const values: unknown[] = []
    const sentEmails: string[] = []
    const rows = [{
      id: 'ob-1', user_id: USER, to_email: 'a@example.test', template: 'problem_received',
      locale: 'en', priority: 2, attempts: 0,
      ...over,
    }]
    const db = Object.assign(
      async function db(strings: TemplateStringsArray, ...vals: unknown[]) {
        const text = strings.join('$?').trim()
        calls.push(text)
        values.push(...vals)
        if (text.includes('count(*)')) return [{ n: 0 }]
        if (text.includes('from public.email_suppressions')) return over.suppressed ? [{ reason: 'hard_bounce' }] : []
        if (text.includes('from public.email_outbox')) return rows
        return []
      },
      { json: (v: unknown) => v, calls, values, sentEmails },
    )
    return db
  }
  const asSql = (db: ReturnType<typeof makeDb>) => db as unknown as import('../sql').Sql

  it('sends a queued email and marks it sent', async () => {
    const db = makeDb()
    const send = vi.fn(async () => 'brevo-id-1')
    const out = await sendOutbox(asSql(db), 250, { fetchImpl: send as never })
    expect(out).toEqual([{ id: 'ob-1', ok: true, status: 'sent', attempts: 1 }])
    expect(send).toHaveBeenCalledWith('a@example.test', expect.any(String), expect.stringContaining('https://payung.example/api/v1/me/unsubscribe'), expect.any(String), 'Payung Siswa',
      expect.objectContaining({ 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }))
    expect(db.calls.some((t) => t.includes("set status = 'sent'"))).toBe(true)
  })
  it('skips a suppressed address', async () => {
    const db = makeDb({ suppressed: true })
    const send = vi.fn(async () => 'x')
    const out = await sendOutbox(asSql(db), 250, { fetchImpl: send as never })
    expect(out[0]!.status).toBe('suppressed')
    expect(send).not.toHaveBeenCalled()
  })
  it('backs off on failure and gives up after 3 attempts', async () => {
    const db = makeDb({ attempts: 2 })
    const send = vi.fn(async () => { throw new Error('brevo 500') })
    const out = await sendOutbox(asSql(db), 250, { fetchImpl: send as never })
    expect(out[0]).toMatchObject({ ok: false, status: 'failed', attempts: 3 })
    // The attempts value is an interpolated parameter, not SQL text.
    expect((db as unknown as { values: unknown[] }).values).toContain(3)
  })
  it('stops when the daily budget is spent', async () => {
    const db = Object.assign(
      async function db(strings: TemplateStringsArray) {
        const text = strings.join('$?').trim()
        // The count query also mentions email_outbox, so it must match first.
        if (text.includes('count(*)')) return [{ n: 250 }]
        if (text.includes('from public.email_outbox')) return [{ id: 'ob-1', user_id: USER, to_email: 'a@example.test', template: 'problem_received', locale: 'en', priority: 2, attempts: 0 }]
        return []
      },
      { json: (v: unknown) => v },
    )
    const send = vi.fn(async () => 'x')
    const out = await sendOutbox(db as unknown as import('../sql').Sql, 250, { fetchImpl: send as never })
    expect(out[0]!.status).toBe('skipped')
    expect(send).not.toHaveBeenCalled()
  })
})

describe('planReminders', () => {
  const ruleSet = SEED_RULESET as RuleSet
  it('schedules apply_by and expiry leads from the engine result', () => {
    // Expiry 100 days out: applyBy = expiry - 50 = 50 days out, so both leads (14 and 3) are ahead.
    const today = '2026-12-03'
    const expiry = '2027-03-13' // 100 days after today
    const plans = planReminders([{ id: 'o1', user_id: USER, type: 'student_pass', expiry }], ruleSet, today)
    const applyByPlans = plans.filter((p) => p.kind === 'apply_by')
    // applyBy = 2027-01-22; leads 14 and 3 land on 2027-01-08 and 2027-01-19.
    expect(applyByPlans.map((p) => p.sendOn).sort()).toEqual(['2027-01-08', '2027-01-19'])
    const expiryPlans = plans.filter((p) => p.kind === 'expiry')
    expect(expiryPlans.map((p) => p.sendOn).sort()).toEqual(['2027-02-27', '2027-03-10', '2027-03-13'])
  })
  it('never schedules a date in the past', () => {
    const today = '2026-12-03'
    const expiry = '2026-12-10' // a week out: all expiry leads except day-of are past
    const plans = planReminders([{ id: 'o1', user_id: USER, type: 'student_pass', expiry }], ruleSet, today)
    for (const p of plans) expect(p.sendOn >= today).toBe(true)
    expect(plans.some((p) => p.kind === 'expiry' && p.sendOn === '2026-12-10')).toBe(true)
  })
  it('schedules the insurance window open and latest-minus-7', () => {
    const today = '2026-12-03'
    const expiry = '2027-05-01'
    const plans = planReminders([{ id: 'o1', user_id: USER, type: 'insurance', expiry }], ruleSet, today)
    const windowPlans = plans.filter((p) => p.kind === 'insurance_window')
    // The window is not yet open (engine says not_yet): only the open day, 90 days before expiry.
    expect(windowPlans.map((p) => p.sendOn)).toEqual(['2027-01-31'])
    // With the window open (expiry 40 days out), the today plan plus latest-minus-7 appear.
    const openPlans = planReminders([{ id: 'o2', user_id: USER, type: 'insurance', expiry: '2027-01-12' }], ruleSet, today)
    const openWindow = openPlans.filter((p) => p.kind === 'insurance_window').map((p) => p.sendOn).sort()
    // Latest = 2026-12-22; latest-minus-7 = 2026-12-15; the window opened 2026-10-13 so today is scheduled.
    expect(openWindow).toEqual(['2026-12-03', '2026-12-15'])
  })
})

describe('queueDueReminders stub-shape sanity', () => {
  it('planReminders output rows match the reminders table columns', () => {
    const plans = planReminders([{ id: 'o1', user_id: USER, type: 'student_pass', expiry: '2027-03-01' }], SEED_RULESET as RuleSet, '2026-12-03')
    for (const p of plans) {
      expect(p.kind).toMatch(/^(apply_by|expiry|insurance_window)$/)
      expect(p.sendOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })
})
