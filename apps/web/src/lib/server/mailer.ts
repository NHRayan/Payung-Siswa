// Author: Nahid Hasan Rayan (NHR)
// One way out for every email Payung sends. SMTP (for example a Gmail account with an app
// password) comes first because it needs no domain; Brevo stays as the second option.
import { createTransport, type Transporter } from 'nodemailer'
import { env } from './env'

export interface Mail { to: string; subject: string; text: string; html: string; headers?: Record<string, string> }
export type MailChannel = 'smtp' | 'brevo' | 'none'

export function mailChannel(): MailChannel {
  const e = env()
  if (e.SMTP_USER && e.SMTP_PASS) return 'smtp'
  if (e.BREVO_API_KEY && e.MAIL_FROM) return 'brevo'
  return 'none'
}

/** The sender is the SMTP account itself unless MAIL_FROM names another verified address. */
export function fromAddress(): { name: string; email: string } {
  const e = env()
  return { name: e.MAIL_FROM_NAME, email: e.MAIL_FROM ?? e.SMTP_USER ?? '' }
}

let transport: Transporter | null = null
function smtp(): Transporter {
  if (transport) return transport
  const e = env()
  transport = createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_PORT === 465,
    auth: { user: e.SMTP_USER!, pass: e.SMTP_PASS! },
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 10_000,
  })
  return transport
}

/** Sends one email and returns the provider message id. Throws when no channel is configured or the send fails. */
export async function sendMail(m: Mail): Promise<string> {
  const channel = mailChannel()
  const from = fromAddress()
  if (channel === 'smtp') {
    const info = await smtp().sendMail({
      from: { name: from.name, address: from.email },
      to: m.to, subject: m.subject, text: m.text, html: m.html, headers: m.headers,
    })
    return info.messageId ?? 'smtp'
  }
  if (channel === 'brevo') {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env().BREVO_API_KEY!, 'content-type': 'application/json' },
      body: JSON.stringify({ sender: from, to: [{ email: m.to }], subject: m.subject, textContent: m.text, htmlContent: m.html, headers: m.headers ?? {} }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) throw new Error(`brevo ${res.status}`)
    const body = (await res.json()) as { messageId?: string }
    return body.messageId ?? 'brevo'
  }
  throw new Error('mail not configured')
}
