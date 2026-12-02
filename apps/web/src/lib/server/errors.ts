// Author: Nahid Hasan Rayan (NHR)
import { createHash } from 'node:crypto'
import type { ErrorCode } from '@payung/contract'
import { scrubText } from './scrub'

export class ApiError extends Error {
  constructor(public readonly code: ErrorCode, message: string, public readonly details?: unknown, public readonly headers?: Record<string, string>) {
    super(message)
  }
}

/** sha1(source + route + first message line with numbers stripped + top stack frame) */
export function fingerprint(source: string, route: string, message: string, stack?: string): string {
  const first = (message.split('\n')[0] ?? '').replace(/\d+/g, '#')
  const top = (stack?.split('\n').find((l) => l.trim().startsWith('at ')) ?? '').trim().replace(/:\d+:\d+/g, '')
  return createHash('sha1').update([source, route, first, top].join('|')).digest('hex')
}

export interface ReportInput {
  source: 'server' | 'client' | 'cron'
  route: string
  message: string
  stack?: string
  requestId?: string
  userId?: string | null
  context?: Record<string, unknown>
}

let sentryReady: Promise<typeof import('@sentry/node') | null> | null = null
async function sentry() {
  if (!process.env.SENTRY_DSN) return null
  sentryReady ??= import('@sentry/node').then((s) => { s.init({ dsn: process.env.SENTRY_DSN, tracesSampleRate: 0 }); return s }).catch(() => null)
  return sentryReady
}

/** Never throws. Errors reach the first-party tables first and Sentry second. */
export async function reportError(input: ReportInput): Promise<void> {
  try {
    const message = scrubText(input.message)
    const stack = input.stack ? scrubText(input.stack) : undefined
    const fp = fingerprint(input.source, input.route, message, stack)
    const top = stack?.split('\n').find((l) => l.trim().startsWith('at '))?.trim() ?? null
    const { sql } = await import('./sql')
    await sql()`select private.report_error(${fp}, ${input.source}, ${input.route}, ${message}, ${top}, ${sql().json((input.context ?? {}) as never)}, ${input.userId ?? null}, ${input.requestId ?? null})`
    const s = await sentry()
    s?.captureException(Object.assign(new Error(message), { stack }), { tags: { source: input.source, route: input.route } })
  } catch (e) {
    console.error(JSON.stringify({ level: 'fatal', msg: 'reportError failed', err: String(e) }))
  }
}
