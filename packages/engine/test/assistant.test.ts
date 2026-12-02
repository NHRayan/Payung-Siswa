// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { matchKnowledge } from '../assistant'
import { SEED_RULES, SEED_KIT, SEED_OFFICES, SEED_TASKS, SEED_FAQ } from '@payung/contract/seed'

const pack = { ruleSetVersion: 1, kitVersion: 1, rules: SEED_RULES, kit: SEED_KIT, offices: SEED_OFFICES, tasks: SEED_TASKS, faq: SEED_FAQ }

describe('lite assistant', () => {
  it('finds the office for an office question', () => {
    const r = matchKnowledge('where is the MJIIT office', pack)
    expect(r.navigate).toContain('mjiit-office')
    expect(r.mode).toBe('lite')
  })
  it('marks unverified answers as unverified', () => {
    expect(matchKnowledge('passport 18 months', pack).verified).toBe(false)
  })
  it('admits when it has nothing', () => {
    const r = matchKnowledge('zzzz qqqq', pack)
    expect(r.verified).toBe(false)
    expect(r.navigate).toBe('/offices')
  })
  it('falls back to English text for missing locales', () => {
    expect(matchKnowledge('apply 50 days', pack, 'ar').answer.length).toBeGreaterThan(0)
  })
})
