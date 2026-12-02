// Author: Nahid Hasan Rayan (NHR)
// Server components fetch from the API routes (same-origin). When the API is unreachable
// (no database in dev), the seed fallback keeps pages renderable — mock-first all the way down.
import 'server-only'
import type { KitSnapshot, Office, RuleSet } from '@payung/contract'
import { RuleSetSchema, KitSnapshotSchema } from '@payung/contract'
import { SEED_RULESET, SEED_KIT, SEED_OFFICES } from '@payung/contract/seed'
import FALLBACK from './ruleset.fallback.json'

async function getJson<T>(path: string): Promise<T | null> {
  try {
    // Relative to the running app: headers() gives the host the page was requested on.
    const { headers } = await import('next/headers')
    const h = await headers()
    const host = h.get('x-forwarded-host') ?? h.get('host') ?? '127.0.0.1:3000'
    const proto = h.get('x-forwarded-proto') ?? 'http'
    const res = await fetch(`${proto}://${host}${path}`, { next: { revalidate: 60 } })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export const apiServer = {
  async kit(): Promise<KitSnapshot> {
    const data = await getJson<KitSnapshot>('/api/v1/kit')
    if (data) {
      try {
        return KitSnapshotSchema.parse(data)
      } catch { /* fall to fallback */ }
    }
    return { version: 1, publishedAt: SEED_RULESET.publishedAt, items: SEED_KIT }
  },
  async rules(): Promise<RuleSet> {
    const data = await getJson<RuleSet>('/api/v1/rules/current')
    if (data) {
      try {
        return RuleSetSchema.parse(data)
      } catch { /* fall to fallback */ }
    }
    return RuleSetSchema.parse(FALLBACK)
  },
  async offices(): Promise<Office[]> {
    const data = await getJson<Office[]>('/api/v1/offices')
    return data ?? SEED_OFFICES
  },
}
