// Author: Nahid Hasan Rayan (NHR)
// Slice D: the outbox sender, the templates, the unsubscribe signature and the
// webhook verification. Auth mail never enters this path (Supabase owns it);
// only app mail flows through here. Without BREVO_API_KEY everything stays
// queued, which is the honest free-tier state.
import { createHmac, timingSafeEqual, createHash } from 'node:crypto'
import type { Sql } from './sql'
import { env } from './env'
import { renderRoadmapSummary } from './templates/roadmapSummary'

const UNSUBSCRIBE_TTL_MS = 30 * 24 * 3_600_000

export const sha256Hex = (s: string): string => createHash('sha256').update(s).digest('hex')

// ---------------------------------------------------------------------------
// Unsubscribe links: HMAC of user id + scope + expiry, verified with a
// constant-time compare. Subjects and links never carry dates or amounts.

export function signUnsubscribe(userId: string, scope: string, nowMs: number): string {
  const exp = Math.floor((nowMs + UNSUBSCRIBE_TTL_MS) / 1000)
  const sig = createHmac('sha256', env().RATE_LIMIT_SALT).update(`${userId}.${scope}.${exp}`).digest('hex').slice(0, 32)
  return `${exp}.${sig}`
}

export function verifyUnsubscribe(userId: string, scope: string, token: string, nowMs: number): boolean {
  const [expRaw, sig] = token.split('.')
  const exp = Number(expRaw)
  if (!Number.isInteger(exp) || exp * 1000 < nowMs || !sig) return false
  const expected = createHmac('sha256', env().RATE_LIMIT_SALT).update(`${userId}.${scope}.${exp}`).digest('hex').slice(0, 32)
  return sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
}

// ---------------------------------------------------------------------------
// Templates: plain text first, minimal HTML, four locales, ar is RTL.
// Subjects never contain dates or amounts (A12 rule from the spec).

export type EmailTemplate = 'problem_received' | 'problem_replied' | 'reminder_apply_by' | 'reminder_expiry' | 'reminder_window' | 'owner_digest'
/** Templates rendered from their outbox payload rather than the fixed strings below. */
export type PayloadTemplate = 'roadmap_summary'

interface TemplateText { subject: string; text: string; html: string }

const TEMPLATES: Record<EmailTemplate, Record<string, TemplateText>> = {
  problem_received: {
    en: {
      subject: 'We received your report',
      text: 'Thank you. We received your report and will look at it. You can keep using the app in the meantime.\nUnsubscribe: {unsubscribe}',
      html: '<p>Thank you. We received your report and will look at it. You can keep using the app in the meantime.</p><p><a href="{unsubscribe}">Unsubscribe</a></p>',
    },
    ms: {
      subject: 'Kami terima laporan anda',
      text: 'Terima kasih. Kami telah menerima laporan anda dan akan menelitinya. Anda boleh terus menggunakan aplikasi ini.\nNyah langgan: {unsubscribe}',
      html: '<p>Terima kasih. Kami telah menerima laporan anda dan akan menelitinya. Anda boleh terus menggunakan aplikasi ini.</p><p><a href="{unsubscribe}">Nyah langgan</a></p>',
    },
    'zh-Hans': {
      subject: '我们收到了您的报告',
      text: '谢谢。我们已收到您的报告，会尽快查看。您仍可继续使用本应用。\n取消订阅：{unsubscribe}',
      html: '<p>谢谢。我们已收到您的报告，会尽快查看。您仍可继续使用本应用。</p><p><a href="{unsubscribe}">取消订阅</a></p>',
    },
    ar: {
      subject: 'تلقينا بلاغك',
      text: 'شكرا. تلقينا بلاغك وسنراجعه. يمكنك الاستمرار في استخدام التطبيق.\nإلغاء الاشتراك: {unsubscribe}',
      html: '<p dir="rtl">شكرا. تلقينا بلاغك وسنراجعه. يمكنك الاستمرار في استخدام التطبيق.</p><p dir="rtl"><a href="{unsubscribe}">إلغاء الاشتراك</a></p>',
    },
  },
  problem_replied: {
    en: {
      subject: 'An update on your report',
      text: 'There is an update on your report. Open the app to read it.\nUnsubscribe: {unsubscribe}',
      html: '<p>There is an update on your report. Open the app to read it.</p><p><a href="{unsubscribe}">Unsubscribe</a></p>',
    },
    ms: {
      subject: 'Kemas kini laporan anda',
      text: 'Terdapat kemas kini mengenai laporan anda. Buka aplikasi untuk membacanya.\nNyah langgan: {unsubscribe}',
      html: '<p>Terdapat kemas kini mengenai laporan anda. Buka aplikasi untuk membacanya.</p><p><a href="{unsubscribe}">Nyah langgan</a></p>',
    },
    'zh-Hans': {
      subject: '您的报告有更新',
      text: '您的报告有新的进展。打开应用查看详情。\n取消订阅：{unsubscribe}',
      html: '<p>您的报告有新的进展。打开应用查看详情。</p><p><a href="{unsubscribe}">取消订阅</a></p>',
    },
    ar: {
      subject: 'تحديث عن بلاغك',
      text: 'يوجد تحديث عن بلاغك. افتح التطبيق لقراءته.\nإلغاء الاشتراك: {unsubscribe}',
      html: '<p dir="rtl">يوجد تحديث عن بلاغك. افتح التطبيق لقراءته.</p><p dir="rtl"><a href="{unsubscribe}">إلغاء الاشتراك</a></p>',
    },
  },
  // Reminder subjects name the obligation only, never the date.
  reminder_apply_by: {
    en: { subject: 'Time to prepare your application', text: 'Your renewal application window is near. Open Payung Siswa to see the exact dates.\nUnsubscribe: {unsubscribe}', html: '<p>Your renewal application window is near. Open Payung Siswa to see the exact dates.</p><p><a href="{unsubscribe}">Unsubscribe</a></p>' },
    ms: { subject: 'Masa untuk sediakan permohonan anda', text: 'Tetingkap permohonan pembaharuan anda sudah hampir. Buka Payung Siswa untuk melihat tarikh tepat.\nNyah langgan: {unsubscribe}', html: '<p>Tetingkap permohonan pembaharuan anda sudah hampir. Buka Payung Siswa untuk melihat tarikh tepat.</p><p><a href="{unsubscribe}">Nyah langgan</a></p>' },
    'zh-Hans': { subject: '该准备您的申请了', text: '您的续签申请窗口临近。打开 Payung Siswa 查看确切日期。\n取消订阅：{unsubscribe}', html: '<p>您的续签申请窗口临近。打开 Payung Siswa 查看确切日期。</p><p><a href="{unsubscribe}">取消订阅</a></p>' },
    ar: { subject: 'حان وقت تجهيز طلبك', text: 'اقترب موعد نافذة طلب تجديدك. افتح Payung Siswa لمعرفة التواريخ الدقيقة.\nإلغاء الاشتراك: {unsubscribe}', html: '<p dir="rtl">اقترب موعد نافذة طلب تجديدك. افتح Payung Siswa لمعرفة التواريخ الدقيقة.</p><p dir="rtl"><a href="{unsubscribe}">إلغاء الاشتراك</a></p>' },
  },
  reminder_expiry: {
    en: { subject: 'Your document expires soon', text: 'One of your documents is close to its expiry. Open Payung Siswa to see which one and what to do.\nUnsubscribe: {unsubscribe}', html: '<p>One of your documents is close to its expiry. Open Payung Siswa to see which one and what to do.</p><p><a href="{unsubscribe}">Unsubscribe</a></p>' },
    ms: { subject: 'Dokumen anda akan tamat tempoh', text: 'Salah satu dokumen anda hampir tamat tempoh. Buka Payung Siswa untuk mengetahui yang mana dan apa perlu dibuat.\nNyah langgan: {unsubscribe}', html: '<p>Salah satu dokumen anda hampir tamat tempoh. Buka Payung Siswa untuk mengetahui yang mana dan apa perlu dibuat.</p><p><a href="{unsubscribe}">Nyah langgan</a></p>' },
    'zh-Hans': { subject: '您的证件即将到期', text: '您的一份证件即将到期。打开 Payung Siswa 查看是哪一份以及该怎么做。\n取消订阅：{unsubscribe}', html: '<p>您的一份证件即将到期。打开 Payung Siswa 查看是哪一份以及该怎么做。</p><p><a href="{unsubscribe}">取消订阅</a></p>' },
    ar: { subject: 'مستندك يقترب من الانتهاء', text: 'أحد مستنداتك يقترب من تاريخ انتهائه. افتح Payung Siswa لمعرفة أي منها وما يجب فعله.\nإلغاء الاشتراك: {unsubscribe}', html: '<p dir="rtl">أحد مستنداتك يقترب من تاريخ انتهائه. افتح Payung Siswa لمعرفة أي منها وما يجب فعله.</p><p dir="rtl"><a href="{unsubscribe}">إلغاء الاشتراك</a></p>' },
  },
  reminder_window: {
    en: { subject: 'An application window is open', text: 'An application window you track is open now. Open Payung Siswa for the details.\nUnsubscribe: {unsubscribe}', html: '<p>An application window you track is open now. Open Payung Siswa for the details.</p><p><a href="{unsubscribe}">Unsubscribe</a></p>' },
    ms: { subject: 'Tetingkap permohonan dibuka', text: 'Tetingkap permohonan yang anda jejak kini dibuka. Buka Payung Siswa untuk butirannya.\nNyah langgan: {unsubscribe}', html: '<p>Tetingkap permohonan yang anda jejak kini dibuka. Buka Payung Siswa untuk butirannya.</p><p><a href="{unsubscribe}">Nyah langgan</a></p>' },
    'zh-Hans': { subject: '一个申请窗口已开放', text: '您关注的一个申请窗口现已开放。打开 Payung Siswa 了解详情。\n取消订阅：{unsubscribe}', html: '<p>您关注的一个申请窗口现已开放。打开 Payung Siswa 了解详情。</p><p><a href="{unsubscribe}">取消订阅</a></p>' },
    ar: { subject: 'نافذة تقديم مفتوحة', text: 'نافذة تقديم تتابعها مفتوحة الآن. افتح Payung Siswa للتفاصيل.\nإلغاء الاشتراك: {unsubscribe}', html: '<p dir="rtl">نافذة تقديم تتابعها مفتوحة الآن. افتح Payung Siswa للتفاصيل.</p><p dir="rtl"><a href="{unsubscribe}">إلغاء الاشتراك</a></p>' },
  },
  owner_digest: {
    en: { subject: 'Payung Siswa digest', text: '{body}', html: '<p>{body}</p>' },
    ms: { subject: 'Ringkasan Payung Siswa', text: '{body}', html: '<p>{body}</p>' },
    'zh-Hans': { subject: 'Payung Siswa 摘要', text: '{body}', html: '<p>{body}</p>' },
    ar: { subject: 'ملخص Payung Siswa', text: '{body}', html: '<p dir="rtl">{body}</p>' },
  },
}

export function renderTemplate(template: EmailTemplate, locale: string): TemplateText {
  return TEMPLATES[template][locale] ?? TEMPLATES[template].en!
}

// ---------------------------------------------------------------------------
// The sender. One pass over the queue, priority order, budget-capped, 3
// attempts with backoff, suppressions checked before send.

interface OutboxRow {
  id: string
  user_id: string | null
  to_email: string
  template: string
  locale: string
  priority: number
  attempts: number
  payload?: { body?: string; expiry?: string; name?: string } | null
}

export interface SendResult {
  id: string
  ok: boolean
  status: 'sent' | 'failed' | 'suppressed' | 'skipped'
  attempts: number
  error?: string
}

/** One email through the Brevo transactional API. Returns the provider id or throws. */
export async function sendViaBrevo(to: string, subject: string, text: string, html: string, senderName: string, headers: Record<string, string> = {}): Promise<string> {
  const key = env().BREVO_API_KEY
  if (!key) throw new Error('BREVO_API_KEY not set')
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ sender: { name: senderName, email: 'noreply@payungsiswa.app' }, to: [{ email: to }], subject, textContent: text, htmlContent: html, headers }),
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`brevo ${res.status}`)
  const body = (await res.json()) as { messageId?: string }
  return body.messageId ?? 'unknown'
}

export interface SendAllOptions {
  /** Send only these outbox rows, for example the one a user just asked for. */
  onlyIds?: string[]
  fetchImpl?: typeof sendViaBrevo
  nowMs?: number
}

export async function sendOutbox(db: Sql, budget: number, opts: SendAllOptions = {}): Promise<SendResult[]> {
  const send = opts.fetchImpl ?? sendViaBrevo
  const now = new Date(opts.nowMs ?? Date.now())
  const rows = opts.onlyIds?.length
    ? await db<OutboxRow[]>`
      select id, user_id, to_email, template, locale, priority, attempts, payload
      from public.email_outbox
      where status = 'queued' and attempts < 3 and next_attempt_at <= now() and id in ${db(opts.onlyIds)}
      order by priority, next_attempt_at`
    : await db<OutboxRow[]>`
      select id, user_id, to_email, template, locale, priority, attempts, payload
      from public.email_outbox
      where status = 'queued' and attempts < 3 and next_attempt_at <= now()
      order by priority, next_attempt_at
      limit ${Math.max(1, budget)}`
  const results: SendResult[] = []
  for (const row of rows) {
    const emailHash = sha256Hex(row.to_email)
    const [suppressed] = await db<{ reason: string }[]>`
      select reason from public.email_suppressions where email_hash = ${emailHash}`
    if (suppressed) {
      await db`update public.email_outbox set status = 'suppressed' where id = ${row.id}`
      results.push({ id: row.id, ok: true, status: 'suppressed', attempts: row.attempts })
      continue
    }
    const [budgetRow] = await db<{ n: number }[]>`select count(*)::int as n from public.email_outbox where status = 'sent' and sent_at::date = current_date`
    if ((budgetRow?.n ?? 0) >= budget) {
      results.push({ id: row.id, ok: true, status: 'skipped', attempts: row.attempts })
      continue
    }
    try {
      // The unsubscribe link is per user; the signed token is only good for this scope and 30 days.
      const unsubToken = row.user_id ? signUnsubscribe(row.user_id, 'email_reminders', now.getTime()) : null
      const unsubUrl = row.user_id ? `${env().SITE_URL}/api/v1/me/unsubscribe?u=${row.user_id}&t=${unsubToken}` : null
      const t = row.template === 'roadmap_summary' && row.payload?.expiry
        ? renderRoadmapSummary({ expiry: row.payload.expiry, name: row.payload.name ?? null, locale: row.locale, siteUrl: env().SITE_URL, unsubscribeUrl: unsubUrl })
        : renderTemplate(row.template as EmailTemplate, row.locale)
      // The owner digest carries its alert lines in the outbox payload.
      const body = row.payload?.body ?? ''
      let text = t.text.replace(/\{unsubscribe\}/g, unsubUrl ?? '')
      let html = t.html.replace(/\{unsubscribe\}/g, unsubUrl ?? '')
      if (body) {
        text = text.replace(/\{body\}/g, body)
        html = html.replace(/\{body\}/g, body)
      }
      // List-Unsubscribe lets mail clients offer the one-click unsubscribe Gmail and others show.
      const extraHeaders: Record<string, string> = unsubUrl ? { 'List-Unsubscribe': `<${unsubUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {}
      const providerId = await send(row.to_email, t.subject, text, html, 'Payung Siswa', extraHeaders)
      await db`update public.email_outbox set status = 'sent', sent_at = now(), provider_id = ${providerId} where id = ${row.id}`
      results.push({ id: row.id, ok: true, status: 'sent', attempts: row.attempts + 1 })
    } catch (e) {
      const attempts = row.attempts + 1
      const backoffMs = attempts === 1 ? 60_000 : attempts === 2 ? 600_000 : 0
      await db`update public.email_outbox set attempts = ${attempts}, next_attempt_at = now() + (${backoffMs} * interval '1 millisecond'),
        status = ${attempts >= 3 ? 'failed' : 'queued'}, error = ${e instanceof Error ? e.message : String(e)} where id = ${row.id}`
      results.push({ id: row.id, ok: false, status: 'failed', attempts, error: e instanceof Error ? e.message : String(e) })
    }
  }
  return results
}
