// Author: Nahid Hasan Rayan (NHR)
// The student's Ask NHR choices and what NHR remembers. GET shows it, PUT changes the two
// switches, DELETE forgets everything (or one plan with ?goal=).
import { route, json } from '@/lib/server/http'
import { sql } from '@/lib/server/sql'
import { clearMemory, forgetGoal, getMemory, getPrefs, memoryContext, setPrefs, PrefsSchema, type NhrPrefs } from '@/lib/server/nhr-store'

export const GET = route({ name: 'assistant.memory', auth: 'user', rate: { scope: 'assistant.memory', max: 60, windowSec: 60, by: 'user' } },
  async ({ user }) => {
    const db = sql()
    const prefs = await getPrefs(db, user!.id)
    if (!prefs.remember) return json({ ...prefs, memory: null })
    const m = await getMemory(db, user!.id)
    const ctx = memoryContext(m)
    return json({ ...prefs, memory: { topics: ctx.topics, goals: m.goals, lastQuestion: m.turns.at(-1)?.q ?? null, updatedAt: m.updatedAt } })
  })

export const PUT = route<NhrPrefs>({ name: 'assistant.memory.put', auth: 'user', stateChanging: true, body: PrefsSchema, maxBytes: 256,
  rate: { scope: 'assistant.memory.put', max: 20, windowSec: 600, by: 'user' } },
  async ({ user, body }) => json(await setPrefs(sql(), user!.id, body)))

export const DELETE = route({ name: 'assistant.memory.delete', auth: 'user', stateChanging: true,
  rate: { scope: 'assistant.memory.delete', max: 20, windowSec: 600, by: 'user' } },
  async ({ user, url }) => {
    const goal = url.searchParams.get('goal')
    if (goal) await forgetGoal(sql(), user!.id, goal.slice(0, 80))
    else await clearMemory(sql(), user!.id)
    return json({ ok: true })
  })
