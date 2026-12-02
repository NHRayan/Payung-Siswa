// Author: Nahid Hasan Rayan (NHR)
// Server-side Postgres access over the Supabase pooler. Runs as the database owner, so it is used only in route handlers and jobs.
import postgres from 'postgres'
import { env } from './env'

export type Sql = ReturnType<typeof postgres>
const g = globalThis as unknown as { __payungSql?: Sql }

export function sql(): Sql {
  if (!g.__payungSql) {
    g.__payungSql = postgres(env().DATABASE_URL, {
      max: 5, idle_timeout: 20, connect_timeout: 10, prepare: false,
      ssl: env().DATABASE_SSL === 'false' ? false : 'require',
    })
  }
  return g.__payungSql
}
