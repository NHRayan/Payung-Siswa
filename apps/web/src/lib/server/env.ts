// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'

const Schema = z.object({
  DATABASE_URL: z.string().min(1),
  DATABASE_SSL: z.string().default('true'),
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  // Trimmed: a pasted value with a trailing newline broke the email callback URL.
  SITE_URL: z.string().trim().url(),
  ALLOWED_ORIGINS: z.string().default(''),
  CRON_SECRET: z.string().min(16),
  RATE_LIMIT_SALT: z.string().min(16),
  SENTRY_DSN: z.string().optional(),
  RELEASE_SHA: z.string().default('dev'),
  BREVO_API_KEY: z.string().optional(),
  BREVO_WEBHOOK_SECRET: z.string().optional(),
  // Outgoing mail over SMTP. A Gmail account with an app password works without owning a domain:
  // SMTP_USER=you@gmail.com, SMTP_PASS=<16-letter app password>. Host and port default to Gmail.
  SMTP_HOST: z.string().trim().default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().default(465),
  SMTP_USER: z.string().trim().optional(),
  SMTP_PASS: z.string().transform((v) => v.replace(/\s+/g, '')).optional(),
  MAIL_FROM: z.string().trim().email().optional(),
  MAIL_FROM_NAME: z.string().trim().default('Payung Siswa'),
  AI_PROVIDER: z.string().default('openrouter'),
  AI_BASE_URL: z.string().optional(),
  /** Comma-separated OpenRouter model ids, first choice first. Defaults to the free models router. */
  AI_MODEL: z.string().optional(),
  OPENROUTER_API_KEY: z.string().trim().min(10).optional(),
  /** Model calls per KL day for the whole site. The free OpenRouter tier allows about 50. */
  ASSISTANT_DAILY_CAP: z.string().default('45'),
  /** Web push (VAPID). Generate once with: npx web-push generate-vapid-keys */
  VAPID_PUBLIC_KEY: z.string().trim().optional(),
  VAPID_PRIVATE_KEY: z.string().trim().optional(),
  VAPID_SUBJECT: z.string().trim().default('mailto:nhrayan@gmail.com'),
  OWNER_EMAIL: z.string().email().optional(),
})
export type Env = z.infer<typeof Schema>

let cached: Env | null = null
/** Parsed lazily so `next build` never needs secrets. */
export function env(): Env {
  if (cached) return cached
  const raw: Record<string, string | undefined> = { ...process.env, RELEASE_SHA: process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.RELEASE_SHA }
  for (const k of Object.keys(raw)) if (raw[k] === '') delete raw[k]
  // Prefer the explicit app setting; fall back to Supabase's pooled connection.
  raw.DATABASE_URL = raw.DATABASE_URL?.trim() || raw.POSTGRES_URL?.trim()
  cached = Schema.parse(raw)
  return cached
}
