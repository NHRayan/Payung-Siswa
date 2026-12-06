// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { QUOTES, shuffledQuotes } from '../quotes'

describe('Home quotes', () => {
  it('has 80 different quotes, each credited', () => {
    expect(QUOTES).toHaveLength(80)
    expect(new Set(QUOTES.map((q) => q.text)).size).toBe(80)
    for (const q of QUOTES) {
      expect(q.by.trim().length).toBeGreaterThan(1)
      expect(q.text.length).toBeLessThan(200)
    }
  })

  it('shuffles differently by seed and keeps every quote', () => {
    const a = shuffledQuotes(1, null)
    const b = shuffledQuotes(2, null)
    expect(a.map((q) => q.text)).not.toEqual(b.map((q) => q.text))
    expect(new Set(a.map((q) => q.text)).size).toBe(80)
  })

  it('never opens with the quote shown last time', () => {
    for (let seed = 1; seed < 200; seed++) {
      const first = shuffledQuotes(seed, null)[0]!.text
      expect(shuffledQuotes(seed, first)[0]!.text).not.toBe(first)
    }
  })
})
