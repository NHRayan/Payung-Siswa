// Author: Nahid Hasan Rayan (NHR)
// Web push: reminders reach the phone or laptop even when Payung is closed. The device sends its
// push subscription and the reminder times it wants; the hourly cron sends what is due, once.
import webpush from 'web-push'
import { z } from 'zod'
import { env } from './env'
import type { Sql } from './sql'

export const ScheduleItemSchema = z.object({
  key: z.string().min(1).max(80),
  at: z.string().datetime({ offset: true }),
  title: z.string().min(1).max(80),
  body: z.string().max(160).default(''),
  url: z.string().regex(/^\/[A-Za-z0-9/_?=&.-]*$/).max(120).default('/home'),
})
export type ScheduleItem = z.infer<typeof ScheduleItemSchema>

export const SubscriptionSchema = z.object({
  endpoint: z.string().url().max(1000).refine((u) => u.startsWith('https://'), 'https only'),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
})

export const SubscribeBodySchema = z.object({
  subscription: SubscriptionSchema,
  schedule: z.array(ScheduleItemSchema).max(40),
})
export type SubscribeBody = z.infer<typeof SubscribeBodySchema>

export function pushKeys(): { publicKey: string; privateKey: string; subject: string } | null {
  const e = env()
  if (!e.VAPID_PUBLIC_KEY || !e.VAPID_PRIVATE_KEY) return null
  return { publicKey: e.VAPID_PUBLIC_KEY, privateKey: e.VAPID_PRIVATE_KEY, subject: e.VAPID_SUBJECT }
}

export async function saveSubscription(db: Sql, userId: string, body: SubscribeBody, userAgent: string | null): Promise<void> {
  const { endpoint, keys } = body.subscription
  // A browser belongs to whoever signed in last on it, so the endpoint moves with the account.
  await db`insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, schedule, user_agent)
    values (${userId}, ${endpoint}, ${keys.p256dh}, ${keys.auth}, ${db.json(body.schedule as never)}, ${userAgent?.slice(0, 200) ?? null})
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
      schedule = excluded.schedule, user_agent = excluded.user_agent, updated_at = now(), failures = 0`
}

export async function removeSubscription(db: Sql, userId: string, endpoint: string): Promise<void> {
  await db`delete from public.push_subscriptions where user_id = ${userId} and endpoint = ${endpoint}`
}

export interface Payload { title: string; body: string; url: string; tag: string }
export type Sender = (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => Promise<unknown>

export function webPushSender(): Sender | null {
  const k = pushKeys()
  if (!k) return null
  return (sub, payload) => webpush.sendNotification(sub, payload, {
    TTL: 24 * 3600,
    urgency: 'normal',
    vapidDetails: { subject: k.subject, publicKey: k.publicKey, privateKey: k.privateKey },
  })
}

const GONE = new Set([404, 410])
/** Reminders older than this are skipped rather than sent late. */
const LATE_MS = 36 * 3600_000

interface SubRow { id: string; endpoint: string; p256dh: string; auth: string; schedule: ScheduleItem[] }

export async function sendDuePush(db: Sql, nowMs: number, send: Sender): Promise<{ sent: number; gone: number; failed: number }> {
  const subs = await db<SubRow[]>`select id, endpoint, p256dh, auth, schedule from public.push_subscriptions
    where jsonb_array_length(schedule) > 0 and failures < 10`
  let sent = 0, gone = 0, failed = 0
  for (const sub of subs) {
    const due = (Array.isArray(sub.schedule) ? sub.schedule : []).filter((i) => {
      const at = Date.parse(i.at)
      return Number.isFinite(at) && at <= nowMs && nowMs - at <= LATE_MS
    })
    if (!due.length) continue
    const already = await db<{ key: string }[]>`select key from public.push_sent where subscription_id = ${sub.id} and key in ${db(due.map((d) => d.key))}`
    const done = new Set(already.map((r) => r.key))
    for (const item of due.filter((d) => !done.has(d.key))) {
      const payload: Payload = { title: item.title, body: item.body, url: item.url, tag: item.key }
      try {
        // Claim first so a slow send can never go out twice.
        const claimed = await db`insert into public.push_sent (subscription_id, key) values (${sub.id}, ${item.key}) on conflict do nothing returning 1`
        if (!claimed.length) continue
        await send({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload))
        await db`update public.push_subscriptions set last_sent_at = now(), failures = 0 where id = ${sub.id}`
        sent++
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode
        if (status && GONE.has(status)) {
          await db`delete from public.push_subscriptions where id = ${sub.id}`
          gone++
          break
        }
        await db`update public.push_subscriptions set failures = failures + 1 where id = ${sub.id}`
        failed++
      }
    }
  }
  await db`delete from public.push_sent where sent_at < now() - interval '120 days'`
  return { sent, gone, failed }
}

export async function sendTestPush(db: Sql, userId: string, endpoint: string, send: Sender): Promise<boolean> {
  const [sub] = await db<SubRow[]>`select id, endpoint, p256dh, auth, schedule from public.push_subscriptions where user_id = ${userId} and endpoint = ${endpoint}`
  if (!sub) return false
  const payload: Payload = { title: 'Payung reminders are on', body: 'This is how your renewal reminders will look.', url: '/home', tag: 'payung-test' }
  try {
    await send({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload))
    return true
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode
    if (status && GONE.has(status)) await db`delete from public.push_subscriptions where id = ${sub.id}`
    return false
  }
}
