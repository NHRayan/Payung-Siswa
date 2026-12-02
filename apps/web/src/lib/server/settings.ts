// Author: Nahid Hasan Rayan (NHR)
import { sql } from './sql'

export interface Settings {
  telemetry_enabled: boolean
  accounts_required: boolean
  maintenance: boolean
  assistant_mode: 'lite' | 'ai' | 'off'
  email_daily_budget: number
  privacy_version: string
  flags: Record<string, boolean>
}
const DEFAULTS: Settings = {
  telemetry_enabled: true, accounts_required: false, maintenance: false, assistant_mode: 'lite',
  email_daily_budget: 250, privacy_version: '2026-12-01', flags: {},
}
let cache: { at: number; value: Settings } | null = null

/** Cached for 10 seconds per instance. */
export async function getSettings(): Promise<Settings> {
  if (cache && Date.now() - cache.at < 10_000) return cache.value
  const rows = await sql()<{ key: string; value: unknown }[]>`select key, value from public.app_settings`
  const value = { ...DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } as Settings
  cache = { at: Date.now(), value }
  return value
}
export const clearSettingsCache = () => { cache = null }
