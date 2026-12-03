// Author: Nahid Hasan Rayan (NHR)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ENV_KEYS = [
  'DATABASE_URL',
  'POSTGRES_URL',
  'DATABASE_SSL',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SITE_URL',
  'ALLOWED_ORIGINS',
  'CRON_SECRET',
  'RATE_LIMIT_SALT',
  'SENTRY_DSN',
  'RELEASE_SHA',
  'BREVO_API_KEY',
  'BREVO_WEBHOOK_SECRET',
  'AI_PROVIDER',
  'AI_BASE_URL',
  'AI_MODEL',
  'ASSISTANT_DAILY_CAP',
  'OWNER_EMAIL',
  'VERCEL_GIT_COMMIT_SHA',
] as const

const originalEnv = new Map<string, string | undefined>(
  ENV_KEYS.map((key): [string, string | undefined] => [key, process.env[key]])
)

const REQUIRED_ENV = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'test-anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
  SITE_URL: 'https://payung-siswa.example',
  CRON_SECRET: 'c'.repeat(32),
  RATE_LIMIT_SALT: 'r'.repeat(32),
}

describe('environment database URL', () => {
  beforeEach(() => {
    vi.resetModules()

    for (const key of ENV_KEYS) {
      delete process.env[key]
    }

    Object.assign(process.env, REQUIRED_ENV)
  })

  afterEach(() => {
    for (const key of ENV_KEYS) {
      const value = originalEnv.get(key)

      if (value === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = value
      }
    }

    vi.resetModules()
  })

  it('prefers DATABASE_URL when both connection variables exist', async () => {
    process.env.DATABASE_URL = 'postgres://explicit.example/db'
    process.env.POSTGRES_URL = 'postgres://pooled.example/db'

    const { env } = await import('../env')

    expect(env().DATABASE_URL).toBe('postgres://explicit.example/db')
  })

  it('falls back to POSTGRES_URL when DATABASE_URL is absent', async () => {
    process.env.POSTGRES_URL = 'postgres://pooled.example/db'

    const { env } = await import('../env')

    expect(env().DATABASE_URL).toBe('postgres://pooled.example/db')
  })

  it('rejects configuration when neither database URL is provided', async () => {
    const { env } = await import('../env')

    expect(() => env()).toThrow()
  })
})