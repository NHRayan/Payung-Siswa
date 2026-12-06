// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi } from 'vitest'
import { touchActivity, PeopleQuerySchema } from '../people'
import type { Sql } from '../sql'

describe('activity heartbeat', () => {
  it('writes at most once every five minutes per person, and never throws', async () => {
    const db = vi.fn(async () => []) as unknown as Sql
    expect(await touchActivity(db, 'u1', 1_000_000)).toBe(true)
    expect(await touchActivity(db, 'u1', 1_000_000 + 60_000)).toBe(false)
    expect(await touchActivity(db, 'u2', 1_000_000 + 60_000)).toBe(true)
    expect(await touchActivity(db, 'u1', 1_000_000 + 5 * 60_000 + 1)).toBe(true)
    const broken = vi.fn(async () => { throw new Error('no table') }) as unknown as Sql
    expect(await touchActivity(broken, 'u3', 1)).toBe(false)
  })

  it('falls back to safe defaults for unknown filters', () => {
    expect(PeopleQuerySchema.parse({ filter: 'everyone!', sort: 'x', limit: '9999' })).toEqual({ filter: 'all', sort: 'active', limit: 100 })
    expect(PeopleQuerySchema.parse({ filter: 'today', q: ' ali ' })).toMatchObject({ filter: 'today', q: 'ali' })
  })
})
