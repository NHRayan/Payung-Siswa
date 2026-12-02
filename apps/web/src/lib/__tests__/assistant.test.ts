// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { matchKnowledge } from '../assistant'
import { buildKnowledgePack } from '@payung/engine/search'
import { SEED_RULESET, SEED_OFFICES, SEED_TASKS, SEED_KIT, SEED_FAQ } from '@payung/contract/seed'

const pack = buildKnowledgePack({
  ruleSetVersion: SEED_RULESET.version,
  kitVersion: 1,
  rules: SEED_RULESET.rules,
  kit: SEED_KIT,
  offices: SEED_OFFICES,
  tasks: SEED_TASKS,
  faq: SEED_FAQ,
})

describe('lite assistant matcher (client-side, no model)', () => {
  it('answers "when must I apply" from R01 and flags unverified rules', () => {
    const reply = matchKnowledge('When must I apply?', pack, 'en', { context: { type: 'student_pass', expiry: '2027-03-15', applyBy: '2027-01-24', daysBeforeExpiry: 50 } })
    expect(reply.mode).toBe('lite')
    expect(reply.answer).toContain('2027-01-24')
    expect(reply.verified).toBe(false) // seed rules are needs_verification
  })

  it('answers fine questions from the fine rules', () => {
    const reply = matchKnowledge('What is the fine?', pack, 'en')
    expect(reply.verified).toBe(false)
    expect(reply.answer.length).toBeGreaterThan(0)
  })

  it('refuses to guess on unknown questions and offers help', () => {
    const reply = matchKnowledge('xyzzy quux', pack, 'en')
    expect(reply.verified).toBe(true)
    expect(reply.answer.toLowerCase()).toContain('not sure')
  })

  it('localises the not-sure answer', () => {
    const reply = matchKnowledge('xyzzy', pack, 'zh-Hans')
    expect(reply.answer).toContain('NHR')
  })
})
