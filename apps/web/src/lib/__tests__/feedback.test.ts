// Author: Nahid Hasan Rayan (NHR)
import { describe, expect, it } from 'vitest'
import { composeFeedback, parseFeedback, summarise } from '../feedback'

describe('feedback tags', () => {
  it('round-trips every answer', () => {
    const m = composeFeedback({ useful: 4, easier: 'yes', recommend: 'maybe', helps: ['plan', 'reminders'], sender: 'Test Student · A24MJ0001', liked: 'The roadmap', improve: 'More languages' })
    expect(m).toBe('[useful 4/5] [easier yes] [recommend maybe] [helps plan,reminders] [Test Student · A24MJ0001]\nLiked: The roadmap\nImprove: More languages')
    expect(parseFeedback(m)).toEqual({ useful: 4, easier: 'yes', recommend: 'maybe', helps: ['plan', 'reminders'], sender: 'Test Student · A24MJ0001', text: 'Liked: The roadmap\nImprove: More languages' })
  })
  it('works with only ratings, and strips brackets from the sender', () => {
    expect(composeFeedback({ useful: 5, easier: null, recommend: 'yes', helps: [], sender: 'A [x]', liked: ' ', improve: '' })).toBe('[useful 5/5] [recommend yes] [A x]')
  })
  it('reads older ease-only messages', () => {
    expect(parseFeedback('[ease 3/5] [Old · A1] It was ok').useful).toBe(3)
    expect(parseFeedback('[ease 3/5] [Old · A1] It was ok').text).toBe('It was ok')
  })
  it('keeps the message under the 1500-character limit', () => {
    expect(composeFeedback({ useful: 1, easier: 'no', recommend: 'no', helps: [], sender: '', liked: 'a'.repeat(1200), improve: 'b'.repeat(1200) }).length).toBe(1500)
  })
  it('summarises averages and the most helpful features', () => {
    const s = summarise(['[useful 5/5] [easier yes] [recommend yes] [helps plan,ask]', '[useful 3/5] [easier little] [recommend maybe] [helps plan]', 'no tags here'])
    expect(s).toEqual({ count: 3, usefulAvg: 4, easierYes: 50, recommendYes: 50, topHelps: [['plan', 2], ['ask', 1]] })
  })
})
