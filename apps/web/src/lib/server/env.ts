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
  AI_PROVIDER: z.string().default('none'),
  AI_BASE_URL: z.string().optional(),
  AI_MODEL: z.string().optional(),
  ASSISTANT_DAILY_CAP: z.string().default('200'),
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
