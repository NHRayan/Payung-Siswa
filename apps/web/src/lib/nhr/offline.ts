// Author: Nahid Hasan Rayan (NHR)
// The offline engine: answers from the verified facts with no model and no network. It is what
// students get when there is no AI key, the daily quota is used, the provider fails, or the
// phone is offline. Personal dates come from @payung/engine, never from text.
import { renewalDates, renewalCountdown, diffDays, type RenewalDates } from '@payung/engine'
import { STEPS, type StepId } from '../renewal'
import { FACT_BY_ID, APP_ROUTES, type Fact, type Intent } from './facts'
import { Knowledge, rank, confidence } from './knowledge'
import { detectIntents, understand, suggestionsFor, type Reading, type Turn } from './understand'
import type { Citation, HistoryTurn, NextAction, NhrReply, PlanSummary } from './types'

export const DEFAULT_KNOWLEDGE = new Knowledge()

const STEP_LABEL: Record<StepId, string> = {
  passport_check: 'check your passport validity and blank pages',
  passport_copies: 'copy all passport pages',
  photos: 'get 2 photos with a white background',
  insurance: 'make sure your insurance is valid',
  letters: 'request your verification and attendance letters',
  myutm_docs: 'download your registration slip and results from MyUTM',
  pay_fee: 'pay the RM30 admin fee at payhub.utm.my',
  submit: 'submit at the UTMKL Services counter',
  emgs_fee: 'pay the EMGS fee when the invoice arrives',
  collect: 'collect your passport',
}

const ACTIONS: Partial<Record<Intent, string[]>> = {
  renewal: ['/plan', '/plan/ready'],
  submit: ['/plan/ready', '/offices'],
  documents: ['/plan/ready', '/documents'],
  passport: ['/documents', '/plan/ready'],
  fees: ['/plan'],
  collect: ['/plan', '/offices'],
  travel: ['/requests/new', '/plan'],
  insurance: ['/documents', '/medical'],
  hospital: ['/medical', '/medical/now'],
  letters: ['/requests/new/letter'],
  medical: ['/medical', '/medical/now'],
  emergency: ['/medical/now'],
  offices: ['/offices'],
  academic: ['/academic'],
  reminders: ['/me/settings'],
  requests: ['/requests/new', '/requests'],
  account: ['/me/settings'],
  privacy: ['/me/settings'],
}

export { detectIntents }

/** Top items for a question from the built-in knowledge. Deterministic: same question, same facts. */
export function retrieve(question: string, max = 4, k: Knowledge = DEFAULT_KNOWLEDGE): Fact[] {
  return rank(k, question, undefined, max).map((x) => x.item)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
/** "Thu 14 Jan 2027" from a YYYY-MM-DD day, without time zones. */
export function humanDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return `${DAYS[dow]} ${d} ${MONTHS[m - 1]} ${y}`
}

const inDays = (from: string, to: string) => {
  const n = diffDays(to, from)
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 0 ? `in ${n} days` : `${-n} days ago`
}

export interface PersonalPlan { dates: RenewalDates; phase: ReturnType<typeof renewalCountdown>['phase']; doneCount: number; next: StepId | null; today: string }

export function personalPlan(plan: PlanSummary | null): PersonalPlan | null {
  if (!plan?.expiry) return null
  try {
    const dates = renewalDates(plan.expiry)
    const done = new Set(plan.done)
    return {
      dates,
      phase: renewalCountdown(dates, plan.today).phase,
      doneCount: STEPS.filter((s) => done.has(s.id)).length,
      next: STEPS.find((s) => !done.has(s.id))?.id ?? null,
      today: plan.today,
    }
  } catch {
    return null
  }
}

/** The renewal answer with the student's own dates. Every date here comes from the engine. */
export function renewalLine(p: PersonalPlan): string {
  const { dates, today } = p
  const lines: string[] = []
  if (p.phase === 'expired') {
    lines.push(`Your student pass expired on ${humanDay(dates.expiry)}. Go to the UTM International counter as soon as you can.`)
  } else if (p.phase === 'past_last_day') {
    lines.push(`Your pass expires ${humanDay(dates.expiry)} (${inDays(today, dates.expiry)}). The last day to apply without the RM154 Special Pass was ${humanDay(dates.lastDay)}, so submit now and expect the Special Pass.`)
  } else {
    lines.push(`Your pass expires ${humanDay(dates.expiry)}. Start preparing from ${humanDay(dates.start)} (${inDays(today, dates.start)}), submit by ${humanDay(dates.target)} (${inDays(today, dates.target)}), and the last day before the RM154 Special Pass is ${humanDay(dates.lastDay)}.`)
  }
  lines.push(`You have done ${p.doneCount} of ${STEPS.length} steps.${p.next ? ` Next: ${STEP_LABEL[p.next]}.` : ''}`)
  return lines.join(' ')
}

export function cite(facts: Fact[]): Citation[] {
  return facts.map((f) => ({ id: f.id, title: f.kind === 'guide' ? `Payung guide: ${f.title}` : f.title, url: f.url, text: f.text }))
}

export function actionsFor(intents: Intent[], extra: string[] = []): NextAction[] {
  const hrefs = [...new Set([...intents.flatMap((i) => ACTIONS[i] ?? []), ...extra])].slice(0, 3)
  return hrefs.map((href) => ({ href, label: APP_ROUTES[href] ?? 'Official page' }))
}

export function newReplyId(): string {
  const bytes = new Uint8Array(9)
  globalThis.crypto.getRandomValues(bytes)
  return 'r_' + Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14)
}

export const toTurns = (history: HistoryTurn[]): Turn[] => history.map((h) => ({ q: h.q, intents: h.intents.filter(Boolean) as Intent[] }))

export interface Plan { question: string; plan: PlanSummary | null; history?: HistoryTurn[] }

/** Everything NHR works out before choosing between a direct answer and an explanation. */
export interface Analysis { reading: Reading; ranked: ReturnType<typeof rank>; confidence: number; plan: PersonalPlan | null }

export function analyse(input: Plan, k: Knowledge = DEFAULT_KNOWLEDGE): Analysis {
  const reading = understand(input.question, toTurns(input.history ?? []))
  const ranked = reading.kind === 'smalltalk' || reading.kind === 'thanks' ? [] : rank(k, reading.expanded, reading.intents, 4)
  return { reading, ranked, confidence: confidence(ranked), plan: personalPlan(input.plan) }
}

const LEAD: Partial<Record<Reading['kind'], string>> = {
  howto: 'Here is how it works. ',
  explain: 'Here is what the checked facts say. ',
}

export function answerOffline(input: Plan, reason: NhrReply['reason'] = 'offline', id = newReplyId(), k: Knowledge = DEFAULT_KNOWLEDGE, analysis?: Analysis): NhrReply {
  const a = analysis ?? analyse(input, k)
  const { reading, plan } = a
  const intents = reading.intents
  const base = { id, mode: 'offline' as const, reason, intents, kind: reading.kind, confidence: a.confidence }

  if (reading.kind === 'emergency') {
    const f = [FACT_BY_ID.get('emergency')!]
    return { ...base, answer: 'If anyone is in danger, call 999 now. For urgent care on campus call PKU on 03-2615 4457. If you are thinking about hurting yourself, please call 999 or go to the nearest emergency department; you do not have to handle this alone.', answer_status: 'supported', citations: cite(f), next_actions: actionsFor(['emergency']), uncertainty: null, requires_human: true, suggestions: [] }
  }
  if (reading.kind === 'smalltalk') {
    return { ...base, answer: plan
      ? 'Hi! I am NHR. I can see your renewal plan, so ask me anything about your dates, documents, fees, offices, health care or how Payung works.'
      : 'Hi! I am NHR. I help with your student pass renewal, documents, fees, offices, health care, academic links and how Payung works. What would you like to sort out?',
    answer_status: 'supported', citations: [], next_actions: [], uncertainty: null, requires_human: false,
    suggestions: plan ? ['What are my dates?', 'What do I still need?', 'What can you do?'] : ['When should I renew?', 'What documents do I need?', 'What can you do?'] }
  }
  if (reading.kind === 'thanks') {
    return { ...base, answer: 'You are welcome. Anything else I can help you sort out?', answer_status: 'supported', citations: [], next_actions: [], uncertainty: null, requires_human: false, suggestions: suggestionsFor(intents, input.question) }
  }
  if (reading.clarify) {
    return { ...base, answer: reading.clarify.question, answer_status: 'partial', citations: [], next_actions: [], uncertainty: null, requires_human: false, suggestions: reading.clarify.options }
  }

  const facts = a.ranked.map((x) => x.item)
  if (!facts.length || a.confidence < 0.12) {
    return {
      ...base,
      answer: 'I do not have a checked answer for that yet, and I would rather not guess. A person can answer it: send it as a request and the right office replies. I have also passed the question on so the team can add an answer.',
      answer_status: 'out_of_scope', citations: [], next_actions: actionsFor([], ['/requests/new', '/offices']),
      uncertainty: 'No checked fact matches this question.', requires_human: true, suggestions: ['What can you do?'],
    }
  }

  // A second item joins only when it is about the same main topic as the question.
  const primary = intents[0] ?? facts[0]!.intents[0]!
  const topScore = a.ranked[0]!.score
  const top = [facts[0]!, ...a.ranked.slice(1, 2).filter((x) => x.item.intents.includes(primary) && x.item.kind === facts[0]!.kind && x.score >= topScore * 0.75).map((x) => x.item)]
  const wantsDates = intents.includes('renewal') || intents.includes('submit') || reading.kind === 'personal'
  const personal = plan && wantsDates ? renewalLine(plan) : null
  const general = top.map((f) => f.text).join(' ')
  const needsDate = !plan && wantsDates
  const travel = intents.includes('travel')
  const lead = reading.followUp || personal ? '' : (LEAD[reading.kind] ?? '')
  const body = personal ? `${personal} ${top[0]!.id === 'renewal-window' || top[0]!.id === 'app-roadmap' ? '' : top[0]!.text}` : general

  return {
    ...base,
    mode: top[0]!.kind === 'answer' ? 'faq' : 'offline',
    answer: (lead + body).trim(),
    answer_status: travel ? 'partial' : 'supported',
    citations: cite(top),
    next_actions: actionsFor(intents.length ? intents : top[0]!.intents, needsDate ? ['/documents'] : top[0]!.url && top[0]!.kind === 'answer' ? [top[0]!.url] : []),
    uncertainty: travel
      ? 'There is no verified rule on travelling while the pass is processing. Confirm with UTM International first.'
      : needsDate ? 'Add your student pass expiry in Documents and NHR works out your own dates.' : null,
    requires_human: travel,
    suggestions: suggestionsFor(intents.length ? intents : top[0]!.intents, input.question),
  }
}
