// Author: Nahid Hasan Rayan (NHR)
// The offline engine: answers from the verified facts with no model and no network. It is what
// students get when there is no AI key, the daily quota is used, the provider fails, or the
// phone is offline. Personal dates come from @payung/engine, never from text.
import { renewalDates, renewalCountdown, diffDays, type RenewalDates } from '@payung/engine'
import { STEPS, type StepId } from '../renewal'
import { FACTS, FACT_BY_ID, APP_ROUTES, type Fact, type Intent } from './facts'
import type { Citation, NextAction, NhrReply, PlanSummary } from './types'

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

const INTENT_WORDS: Array<[Intent, RegExp]> = [
  ['emergency', /\b(emergency|urgent|ambulance|999|accident|bleeding|chest pain|can'?t breathe|unconscious|danger|police)\b/i],
  ['travel', /\b(travel|trip|fly|flight|go home|go back|abroad|holiday|leave (the )?country|outside malaysia)\b/i],
  ['fees', /\b(fee|fees|pay|payment|cost|price|how much|rm\s?\d+|payhub|invoice)\b/i],
  ['collect', /\b(collect|collection|get (my )?passport back|passport back|return(ed)?|how long|i-?kad)\b/i],
  ['submit', /\b(submit|hand in|where do i (go|send)|counter)\b/i],
  ['documents', /\b(bring|documents?|checklist|need|prepare|photos?|copies|blank pages?|requirements?)\b/i],
  ['letters', /\b(letters?|verification|attendance|confirmation letter|status letter)\b/i],
  ['insurance', /\b(insurance|insurer|etiqa|great eastern|pacific|panel)\b/i],
  ['medical', /\b(sick|doctor|clinic|pku|health|medical|fever|ill|medicine|pharmacy|hospital|unwell)\b/i],
  ['renewal', /\b(renew|renewal|apply|deadline|when|expir\w*|special pass|late|visa|extend|student pass)\b/i],
  ['offices', /\b(office|hours|open|closed|where is|phone|contact|email)\b/i],
  ['software', /\b(wifi|software|microsoft|matlab|spss|adobe|laptop|internet)\b/i],
  ['library', /\b(library|study space|books)\b/i],
  ['academic', /\b(myutm|results|slip|registration|transcript|grades?|exam|course)\b/i],
]

const ACTIONS: Partial<Record<Intent, string[]>> = {
  renewal: ['/plan', '/plan/ready'],
  submit: ['/plan/ready', '/offices'],
  documents: ['/plan/ready', '/documents'],
  fees: ['/plan'],
  collect: ['/plan', '/offices'],
  travel: ['/requests/new', '/plan'],
  insurance: ['/documents', '/medical'],
  letters: ['/requests/new/letter'],
  medical: ['/medical', '/medical/now'],
  emergency: ['/medical/now'],
  offices: ['/offices'],
  academic: ['/academic'],
}

const tokens = (s: string) => s.toLowerCase().normalize('NFKC').split(/[^\p{L}\p{N}-]+/u).filter((t) => t.length > 1)

export function detectIntents(question: string): Intent[] {
  return INTENT_WORDS.filter(([, re]) => re.test(question)).map(([i]) => i)
}

/** Scores facts by intent and keyword overlap. Deterministic, so the same question always gets the same facts. */
export function retrieve(question: string, max = 4): Fact[] {
  const intents = new Set(detectIntents(question))
  const words = new Set(tokens(question))
  const q = question.toLowerCase()
  return FACTS
    .map((f, order) => {
      let score = f.intents.reduce((n, i, k) => n + (intents.has(i) ? (k === 0 ? 4 : 2) : 0), 0)
      for (const k of f.keywords) score += k.includes(' ') ? (q.includes(k) ? 2 : 0) : words.has(k) ? 1 : 0
      return { f, score, order }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, max)
    .map((x) => x.f)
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

function cite(facts: Fact[]): Citation[] {
  return facts.map((f) => ({ id: f.id, title: f.title, url: f.url, text: f.text }))
}

export function actionsFor(intents: Intent[], extra: string[] = []): NextAction[] {
  const hrefs = [...new Set([...intents.flatMap((i) => ACTIONS[i] ?? []), ...extra])].slice(0, 3)
  return hrefs.map((href) => ({ href, label: APP_ROUTES[href] ?? href }))
}

export function newReplyId(): string {
  const bytes = new Uint8Array(9)
  globalThis.crypto.getRandomValues(bytes)
  return 'r_' + Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14)
}

export function answerOffline(input: { question: string; plan: PlanSummary | null }, reason: NhrReply['reason'] = 'offline', id = newReplyId()): NhrReply {
  const intents = detectIntents(input.question)
  const facts = retrieve(input.question)
  const plan = personalPlan(input.plan)
  const base = { id, mode: 'offline' as const, reason }

  if (intents.includes('emergency')) {
    const f = [FACT_BY_ID.get('emergency')!]
    return { ...base, answer: 'If anyone is in danger, call 999 now. For urgent care on campus call PKU on 03-2615 4457.', answer_status: 'supported', citations: cite(f), next_actions: actionsFor(['emergency']), uncertainty: null, requires_human: true }
  }

  if (!facts.length) {
    return {
      ...base,
      answer: 'NHR answers only from checked facts about your student pass, documents, offices and health, and this question is not covered yet. A person can answer it: send it as a request and the right office replies.',
      answer_status: 'out_of_scope', citations: [], next_actions: actionsFor([], ['/requests/new', '/offices']),
      uncertainty: 'No verified fact matches this question.', requires_human: true,
    }
  }

  // A second fact joins only when it is about the same main topic as the question.
  const primary = intents[0] ?? facts[0]!.intents[0]!
  const top = [facts[0]!, ...facts.slice(1, 2).filter((f) => f.intents.includes(primary))]
  const personal = plan && (intents.includes('renewal') || intents.includes('submit')) ? renewalLine(plan) : null
  const general = top.map((f) => f.text).join(' ')
  const needsDate = !plan && (intents.includes('renewal') || intents.includes('submit'))
  const travel = intents.includes('travel')

  return {
    ...base,
    answer: personal ? `${personal} ${top[0]!.id === 'renewal-window' ? '' : top[0]!.text}`.trim() : general,
    answer_status: travel ? 'partial' : 'supported',
    citations: cite(top),
    next_actions: actionsFor(intents.length ? intents : top[0]!.intents, needsDate ? ['/documents'] : []),
    uncertainty: travel
      ? 'There is no verified rule on travelling while the pass is processing. Confirm with UTM International first.'
      : needsDate ? 'Add your student pass expiry in Documents and NHR works out your own dates.' : null,
    requires_human: travel,
  }
}
