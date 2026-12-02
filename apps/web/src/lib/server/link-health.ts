// Author: Nahid Hasan Rayan (NHR)
// Weekly kit link health. Only allow-listed hosts are fetched, https only,
// redirects followed manually with each hop re-checked, HEAD then GET fallback.
// A content hash is recorded only for items with track_changes.
import { createHash } from 'node:crypto'
import type { Sql } from './sql'
import { log } from './log'

export const LINK_HOST_ALLOWLIST = new Set([
  'mjiit.utm.my',
  'www.utm.my',
  'international.utm.my',
  'docs.google.com',
  'drive.google.com',
  'sites.google.com',
])

const MAX_HOPS = 3
const TIMEOUT_MS = 8_000
const CONCURRENCY = 4

export interface LinkCheckOutcome {
  url: string
  ok: boolean
  httpStatus: number | null
  finalUrl: string | null
  contentHash: string | null
  error: string | null
}

export class LinkCheckError extends Error {
  constructor(public readonly reason: string) {
    super(reason)
  }
}

/** SSRF guard. Throws instead of returning false so the reason reaches job_runs. */
export function assertFetchable(rawUrl: string): URL {
  const url = new URL(rawUrl)
  if (url.protocol !== 'https:') throw new LinkCheckError('non-https scheme')
  if (url.port !== '' && url.port !== '443') throw new LinkCheckError('custom port')
  if (url.hostname !== url.hostname.toLowerCase()) throw new LinkCheckError('hostname case mismatch')
  const host = url.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal')) throw new LinkCheckError('local host')
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) throw new LinkCheckError('ip or scheme host')
  if (!LINK_HOST_ALLOWLIST.has(host)) throw new LinkCheckError(`host not allow-listed: ${host}`)
  if (url.username || url.password) throw new LinkCheckError('credentials in url')
  return url
}

function hashFrom(headers: Headers): string | null {
  const parts = [headers.get('content-length'), headers.get('etag'), headers.get('last-modified')]
    .filter(Boolean)
    .join('|')
  return parts ? createHash('sha256').update(parts).digest('hex').slice(0, 32) : null
}

async function fetchWithTimeout(url: URL, method: 'HEAD' | 'GET'): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    return await fetch(url, { method, redirect: 'manual', signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

/** HEAD first; some servers reject HEAD, so GET is the fallback. */
export async function probeLink(rawUrl: string, trackChanges: boolean): Promise<LinkCheckOutcome> {
  const start = assertFetchable(rawUrl)
  let url: URL = start
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    // A redirect can point anywhere, so every hop is re-checked against the allow-list.
    try {
      assertFetchable(url.toString())
    } catch (e) {
      if (e instanceof LinkCheckError) {
        return { url: rawUrl, ok: false, httpStatus: null, finalUrl: url.toString(), contentHash: null, error: e.reason }
      }
      throw e
    }
    let res: Response
    try {
      res = await fetchWithTimeout(url, 'HEAD')
    } catch {
      try {
        res = await fetchWithTimeout(url, 'GET')
      } catch (e) {
        return { url: rawUrl, ok: false, httpStatus: null, finalUrl: url.toString(), contentHash: null,
          error: e instanceof Error ? e.message : String(e) }
      }
    }
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get('location')
      if (!loc) return { url: rawUrl, ok: false, httpStatus: res.status, finalUrl: url.toString(), contentHash: null, error: 'redirect without location' }
      if (hop === MAX_HOPS) return { url: rawUrl, ok: false, httpStatus: res.status, finalUrl: url.toString(), contentHash: null, error: 'too many redirects' }
      url = new URL(loc, url)
      continue
    }
    const ok = res.status >= 200 && res.status < 400
    const contentHash = ok && trackChanges ? hashFrom(res.headers) : null
    return { url: rawUrl, ok, httpStatus: res.status, finalUrl: url.toString(), contentHash, error: ok ? null : `status ${res.status}` }
  }
  return { url: rawUrl, ok: false, httpStatus: null, finalUrl: url.toString(), contentHash: null, error: 'too many redirects' }
}

interface KitRow { id: string; url: string; track_changes: boolean; link_state: string; source_fingerprint: string | null }

/** Two consecutive failures mark broken. A changed hash flags the item for re-verification. */
export async function recordLinkChecks(db: Sql, outcomes: readonly LinkCheckOutcome[]): Promise<void> {
  if (!outcomes.length) return
  const byId = new Map(outcomes.map((o) => [o.url, o]))
  const rows = await db<KitRow[]>`select id, url, track_changes, link_state, source_fingerprint
    from public.kit_items where url in ${db(outcomes.map((o) => o.url))}`
  for (const row of rows) {
    const o = byId.get(row.url)
    if (!o) continue
    const failedBefore = row.link_state === 'broken'
    const newState = o.ok ? 'ok' : failedBefore ? 'broken' : 'redirected'
    await db`insert into public.link_checks (item_id, http_status, final_url, content_hash, ok)
      values (${row.id}, ${o.httpStatus}, ${o.finalUrl}, ${o.contentHash}, ${o.ok})`
    const changed = o.ok && o.contentHash !== null && o.contentHash !== row.source_fingerprint
    await db`update public.kit_items set
      link_state = ${changed ? 'changed' : newState},
      last_checked_at = now(),
      source_fingerprint = coalesce(${o.contentHash}, source_fingerprint),
      status = case when ${changed} then 'needs_verification' else status end
      where id = ${row.id}`
  }
}

/** Runs probes with bounded concurrency over the kit's current links. */
export async function checkKitLinks(db: Sql): Promise<LinkCheckOutcome[]> {
  const rows = await db<KitRow[]>`select id, url, track_changes, link_state, source_fingerprint from public.kit_items`
  const outcomes: LinkCheckOutcome[] = []
  for (let i = 0; i < rows.length; i += CONCURRENCY) {
    const batch = rows.slice(i, i + CONCURRENCY)
    const results = await Promise.all(
      batch.map(async (r) => {
        try {
          return await probeLink(r.url, r.track_changes)
        } catch (e) {
          if (e instanceof LinkCheckError) {
            return { url: r.url, ok: false, httpStatus: null, finalUrl: null, contentHash: null, error: e.reason } as LinkCheckOutcome
          }
          log.error('link probe failed', { route: 'cron.tick' })
          throw e
        }
      }),
    )
    outcomes.push(...results)
  }
  await recordLinkChecks(db, outcomes)
  return outcomes
}
