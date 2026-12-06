// Author: Nahid Hasan Rayan (NHR)
// Ask NHR round 4: routing, conversation context, memory and the review queue's grouping.
import { describe, it, expect, vi } from 'vitest'
import { answerQuestion, type ProviderConfig } from '../nhr-ai'
import { clusterOf, initialStatus, memoryContext, nextMemory, type Memory } from '../nhr-store'
import type { NhrReply } from '@/lib/nhr/types'

const provider: ProviderConfig = { apiKey: 'sk-test', models: ['openrouter/free'], siteUrl: 'https://payung.example', timeoutMs: 500 }

function modelSays(reply: unknown, capture?: (body: Record<string, unknown>) => void) {
  return vi.fn(async (_u: string, init: RequestInit) => {
    capture?.(JSON.parse(String(init.body)))
    return new Response(JSON.stringify({ model: 'test/model', choices: [{ message: { content: JSON.stringify(reply) } }] }), { status: 200 })
  }) as unknown as typeof fetch
}

describe('routing keeps the model for explanations', () => {
  it('answers a direct question at once, without calling the model', async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch
    const { reply, route } = await answerQuestion({ question: 'How much is the fee?', locale: 'en', plan: null }, { provider, withinCap: true, fetchImpl })
    expect(route).toBe('quick')
    expect(reply.reason).toBe('quick')
    expect(reply.answer).toContain('RM30')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('sends a "what if" question to the model and keeps its follow-up suggestions', async () => {
    const fetchImpl = modelSays({ answer: 'If you apply after the last day, the RM154 Special Pass applies, so start early.', answer_status: 'supported', citations: ['renewal-window'], next_actions: [{ label: 'Plan', href: '/plan' }], uncertainty: null, requires_human: false, suggestions: ['Where do I submit?', 'Pay RM999 now?'] })
    const { reply, route } = await answerQuestion({ question: 'What happens if I submit late?', locale: 'en', plan: null }, { provider, withinCap: true, fetchImpl })
    expect(route).toBe('explain')
    expect(reply.mode).toBe('ai')
    expect(reply.suggestions).toEqual(['Where do I submit?'])
  })

  it('sends earlier turns, redacted, so follow-ups make sense', async () => {
    let sent: { messages: { role: string; content: string }[] } = { messages: [] }
    const fetchImpl = modelSays({ answer: 'The admin fee is RM30.', answer_status: 'supported', citations: ['renewal-fees'] }, (b) => { sent = b as typeof sent })
    await answerQuestion({ question: 'why is it that much?', locale: 'ms', plan: null,
      history: [{ q: 'My matric is A24MJ0123, when do I renew?', a: 'Submit by Thu 14 Jan 2027.', intents: ['renewal'] }] }, { provider, withinCap: true, fetchImpl })
    const all = JSON.stringify(sent.messages)
    expect(sent.messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user'])
    expect(all).not.toContain('A24MJ0123')
    expect(all).not.toContain('14 Jan 2027')
    expect(sent.messages[0]!.content).toContain('Reply in Bahasa Melayu')
  })

  it('tells the model what the student allowed it to remember', async () => {
    let system = ''
    const fetchImpl = modelSays({ answer: 'Plan the trip after you collect your passport.', answer_status: 'partial', citations: ['travel-during-renewal'] }, (b) => { system = (b as { messages: { content: string }[] }).messages[0]!.content })
    await answerQuestion({ question: 'should I book my flight now?', locale: 'en', plan: null }, { provider, withinCap: true, fetchImpl, memory: { topics: ['travel'], goals: ['Planning to travel (january)'] } })
    expect(system).toContain('Planning to travel (january)')
  })

  it('returns the plan the student stated, for memory', async () => {
    const { goal } = await answerQuestion({ question: 'I want to fly home in January, is that ok?', locale: 'en', plan: null }, { provider: null, withinCap: true })
    expect(goal).toBe('Planning to travel (january)')
  })
})

describe('memory', () => {
  const empty: Memory = { topics: {}, goals: [], turns: [], updatedAt: null }

  it('counts topics, keeps plans once, and stores redacted turns', () => {
    let m = nextMemory(empty, { q: 'My name is Aisha, fees?', a: 'RM30', intents: ['fees'], goal: null }, '2026-12-07T00:00:00Z')
    m = nextMemory(m, { q: 'fly home 5 March 2027?', a: 'Ask the office', intents: ['travel', 'fees'], goal: 'Planning to travel (march)' }, '2026-12-07T01:00:00Z')
    m = nextMemory(m, { q: 'again', a: 'ok', intents: ['emergency'], goal: 'Planning to travel (march)' }, '2026-12-07T02:00:00Z')
    expect(m.topics.fees!.n).toBe(2)
    expect(m.topics.emergency).toBeUndefined()
    expect(m.goals).toHaveLength(1)
    expect(JSON.stringify(m.turns)).not.toContain('Aisha')
    expect(JSON.stringify(m.turns)).not.toContain('5 March 2027')
    expect(memoryContext(m).topics[0]).toBe('fees')
  })

  it('keeps at most 8 turns and 6 plans', () => {
    let m = empty
    for (let i = 0; i < 12; i++) m = nextMemory(m, { q: `q${i}`, a: 'a', intents: [], goal: `Needs a letter for a plan ${i}` }, '2026-12-07T00:00:00Z')
    expect(m.turns).toHaveLength(8)
    expect(m.goals).toHaveLength(6)
  })
})

describe('review queue', () => {
  it('groups the same question asked in a different order or with a name', () => {
    expect(clusterOf('How much is the renewal fee?')).toBe(clusterOf('renewal fee how much'))
    expect(clusterOf('My name is Ali, how much is the renewal fee?')).toBe(clusterOf('My name is Sara, how much is the renewal fee?'))
    expect(clusterOf('where is PKU')).not.toBe(clusterOf('how much is the renewal fee'))
  })

  it('sends weak and unanswered replies to review, not greetings', () => {
    const base: NhrReply = { id: 'r', mode: 'offline', reason: 'quick', answer: 'x', answer_status: 'supported', citations: [], next_actions: [], uncertainty: null, requires_human: false }
    expect(initialStatus({ ...base, answer_status: 'out_of_scope' })).toBe('needs_review')
    expect(initialStatus({ ...base, answer_status: 'supported', confidence: 0.2 })).toBe('needs_review')
    expect(initialStatus({ ...base, answer_status: 'supported', confidence: 0.9 })).toBe('new')
    expect(initialStatus({ ...base, answer_status: 'supported', kind: 'smalltalk' })).toBe('new')
  })
})
