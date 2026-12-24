// Author: Nahid Hasan Rayan (NHR)
// Ask NHR evaluation set: questions students really ask, and what NHR must make of them.
// Add a row whenever the review queue shows a question NHR got wrong.
import { describe, it, expect } from 'vitest'
import { analyse, answerOffline } from '../offline'
import { understand, goalOf, detectIntents } from '../understand'
import { Knowledge, feedbackWeight, rank } from '../knowledge'
import { chooseRoute } from '@/lib/server/nhr-ai'

const plan = { expiry: '2027-03-14', done: [], today: '2026-12-07' }

// [question, expected top item, expected route]
const GOLD: Array<[string, string, 'quick' | 'explain']> = [
  ['how much is the fee', 'renewal-fees', 'quick'],
  ['where do I submit', 'renewal-counter', 'quick'],
  ['how long to get passport back', 'passport-return', 'quick'],
  ['can I fly home in January while renewing?', 'travel-during-renewal', 'explain'],
  ['why do I need to copy every passport page?', 'utm-vs-emgs', 'explain'],
  ['how do I add my documents', 'app-documents', 'quick'],
  ['how do I turn on notifications', 'app-reminders', 'quick'],
  ['notifications not working on iphone', 'app-reminders', 'quick'],
  ['how do I book an appointment', 'app-requests', 'quick'],
  ['I forgot my password', 'app-account', 'quick'],
  ['is my data safe?', 'app-privacy', 'quick'],
  ['does the AI see my passport', 'app-privacy', 'quick'],
  ['I am sick at night where do I go', 'app-medical', 'quick'],
  ['which hospital is near campus', 'panel-near-campus', 'quick'],
  ['what do I bring to the hospital', 'panel-hospital-visit', 'quick'],
  ['how do I register for courses', 'course-registration', 'explain'],
  ['how do I drop a course', 'academic-forms', 'explain'],
  ['where is my timetable', 'calendar-timetable', 'quick'],
  ['library hours', 'libraries', 'quick'],
  ['my passport expires in 10 months', 'passport-validity', 'quick'],
  ['emgs says only biodata page', 'utm-vs-emgs', 'quick'],
  ['what can you do', 'app-ask-nhr', 'quick'],
  ['is there an app', 'app-offline', 'quick'],
  ['yuran pas pelajar berapa', 'renewal-fees', 'quick'],
  ['pasport saya hampir tamat', 'passport-validity', 'quick'],
  ['what does UTM International handle', 'utmi-services', 'quick'],
  ['What happens if I submit late?', 'renewal-counter', 'explain'],
  ['When should I renew my student pass?', 'renewal-window', 'explain'],
]

describe('evaluation set', () => {
  for (const [q, top, route] of GOLD) {
    it(`"${q}"`, () => {
      const a = analyse({ question: q, plan })
      expect(a.ranked[0]?.item.id).toBe(top)
      expect(chooseRoute(a)).toBe(route)
    })
  }

  it('scores at least 90% on the whole set', () => {
    const hits = GOLD.filter(([q, top]) => analyse({ question: q, plan }).ranked[0]?.item.id === top).length
    expect(hits / GOLD.length).toBeGreaterThanOrEqual(0.9)
  })
})

describe('understanding', () => {
  it('reads a short follow-up in the topic of the last turn', () => {
    const r = understand('and how much is it?', [{ q: 'When should I renew my student pass?', intents: ['renewal'] }])
    expect(r.followUp).toBe(true)
    expect(r.intents).toEqual(expect.arrayContaining(['fees', 'renewal']))
  })

  it('does not treat a new topic as a follow-up', () => {
    const r = understand('Where is the library?', [{ q: 'fees', intents: ['fees'] }])
    expect(r.followUp).toBe(false)
    expect(r.intents).not.toContain('fees')
  })

  it('remembers a stated plan without the exact date', () => {
    expect(goalOf('I want to fly home in January')).toBe('Planning to travel (january)')
    expect(goalOf('Need a letter for my scholarship')).toBe('Needs a letter for a scholarship')
    expect(goalOf('what are the library hours')).toBeNull()
  })

  it('asks which renewal when the question is only "renew"', () => {
    const r = answerOffline({ question: 'renew?', plan: null })
    expect(r.answer).toMatch(/Which renewal/)
    expect(r.suggestions).toContain('Renew my medical insurance')
  })

  it('greets, thanks and stays out of the review queue', () => {
    expect(answerOffline({ question: 'hello', plan: null }).kind).toBe('smalltalk')
    expect(answerOffline({ question: 'thank you!', plan: null }).kind).toBe('thanks')
  })

  it('treats self-harm as an emergency', () => {
    expect(detectIntents('I want to hurt myself')).toContain('emergency')
    expect(answerOffline({ question: 'I want to hurt myself', plan: null }).answer).toContain('999')
  })

  it('gives the student their own dates for "what are my dates"', () => {
    const r = answerOffline({ question: 'what are my dates', plan })
    expect(r.answer).toMatch(/Your pass expires/)
  })

  it('offers follow-up questions', () => {
    const r = answerOffline({ question: 'how much is the fee', plan: null })
    expect(r.suggestions!.length).toBeGreaterThan(0)
  })

  it('says it does not know rather than guessing', () => {
    const r = answerOffline({ question: 'where can I buy a sim card', plan: null })
    expect(r.answer_status).toBe('out_of_scope')
  })
})

describe('learning', () => {
  const approved = { id: '7d1f6c2e-0000-4000-8000-000000000001', question: 'Can I work part-time on a student pass?', answer: 'Ask UTM International before taking any job.', sourceTitle: null, sourceUrl: null, intents: ['renewal'], phrases: ['can international students work part time'] }

  it('an approved answer wins for the question it was written for, and its phrasings', () => {
    const k = new Knowledge([approved])
    expect(rank(k, 'can I work part time on my student pass')[0]!.item.kind).toBe('answer')
    const r = answerOffline({ question: 'can international students work part time?', plan: null }, 'quick', 'r1', k)
    expect(r.mode).toBe('faq')
    expect(r.answer).toContain('Ask UTM International')
  })

  it('ratings move an item up or down', () => {
    expect(feedbackWeight(undefined)).toBe(1)
    expect(feedbackWeight({ shown: 20, helpful: 18, unhelpful: 0 })).toBeGreaterThan(1.3)
    expect(feedbackWeight({ shown: 20, helpful: 0, unhelpful: 18 })).toBeLessThan(0.7)
    const liked = new Knowledge([], { pku: { shown: 30, helpful: 0, unhelpful: 25 } })
    const plain = new Knowledge()
    const s1 = rank(liked, 'where is PKU').find((x) => x.item.id === 'pku')!.score
    const s2 = rank(plain, 'where is PKU').find((x) => x.item.id === 'pku')!.score
    expect(s1).toBeLessThan(s2)
  })
})

describe('faculty care and FAI', () => {
  it('sends complaints to the faculty channels', () => {
    const top = rank(new Knowledge([]), 'how do I make a complaint to MJIIT Care').map((s) => s.item.id)
    expect(top.slice(0, 3)).toContain('mjiit-care')
  })
  it('understands Malay complaint words', () => {
    expect(detectIntents('nak buat aduan pasal tandas rosak')).toContain('care')
  })
  it('knows the FAI office', () => {
    expect(rank(new Knowledge([]), 'where is the FAI academic office')[0]!.item.id).toBe('fai-office')
  })
})
