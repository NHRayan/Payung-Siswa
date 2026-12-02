// Author: Nahid Hasan Rayan (NHR)
import { reportError } from './errors'

type Fields = Record<string, unknown>
const emit = (level: string, msg: string, f?: Fields) =>
  (level === 'error' || level === 'fatal' ? console.error : console.log)(JSON.stringify({ level, msg, at: new Date().toISOString(), ...f }))

/** error and fatal also go to report_error. Never pass emails, dates of birth or passport numbers in fields. */
export const log = {
  info: (msg: string, f?: Fields) => emit('info', msg, f),
  warn: (msg: string, f?: Fields) => emit('warn', msg, f),
  error: (msg: string, f?: Fields & { route?: string; stack?: string; requestId?: string }) => {
    emit('error', msg, f)
    void reportError({ source: 'server', route: f?.route ?? 'unknown', message: msg, stack: f?.stack, requestId: f?.requestId })
  },
  fatal: (msg: string, f?: Fields & { route?: string; stack?: string; requestId?: string }) => {
    emit('fatal', msg, f)
    void reportError({ source: 'server', route: f?.route ?? 'unknown', message: msg, stack: f?.stack, requestId: f?.requestId })
  },
}
