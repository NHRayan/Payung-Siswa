// Author: Nahid Hasan Rayan (NHR)
// Understanding a question before answering it: what kind of question it is, which topics it is
// about, whether it continues the last turn ("and how much is it?"), and whether it states a plan
// worth remembering ("I want to fly home in January"). Deterministic and offline: the same words
// always give the same reading, so answers are explainable and testable.
import type { Intent } from './facts'

export type QuestionKind =
  | 'emergency' | 'smalltalk' | 'thanks' | 'personal' | 'explain' | 'howto' | 'feature' | 'fact'

export interface Turn { q: string; intents: Intent[] }

export interface Reading {
  kind: QuestionKind
  intents: Intent[]
  /** True when the question leans on the previous turn for its topic. */
  followUp: boolean
  /** Question text with synonyms and the previous topic folded in, used for retrieval. */
  expanded: string
  /** A plan the student stated, in their words with exact dates removed. */
  goal: string | null
  /** Set when the question is too vague to answer well; the reply asks this instead. */
  clarify: { question: string; options: string[] } | null
}

// Words students actually use, mapped to the words the facts use. Includes Malay and common
// misspellings, so "yuran pas pelajar" and "pasport" find the right facts.
const SYNONYMS: Array<[RegExp, string]> = [
  [/\b(visa|permit|pas pelajar|student visa|sticker|endorsement)\b/gi, 'student pass'],
  [/\b(pasport|passprt|pasprt)\b/gi, 'passport'],
  [/\b(yuran|bayaran|bayar|charges?|charged)\b/gi, 'fee pay'],
  [/\b(sakit|demam|klinik|doktor|ubat)\b/gi, 'sick doctor clinic'],
  [/\b(hospital|hospitals|hosp)\b/gi, 'hospital'],
  [/\b(surat|letter of)\b/gi, 'letter'],
  [/\b(pejabat|kaunter)\b/gi, 'office counter'],
  [/\b(insurans|takaful)\b/gi, 'insurance'],
  [/\b(perpustakaan)\b/gi, 'library'],
  [/\b(renewing|renewed|extension|extend)\b/gi, 'renew'],
  [/\b(notif|notifs|push)\b/gi, 'notification'],
  [/\b(appt|appointment|booking|slot)\b/gi, 'book appointment'],
  [/\b(pw|pwd|passcode)\b/gi, 'password'],
  [/\b(ikad|i kad)\b/gi, 'i-kad'],
  [/\b(aduan|rungutan)\b/gi, 'complaint'],
  [/\b(cadangan)\b/gi, 'suggestion'],
]

const INTENT_WORDS: Array<[Intent, RegExp]> = [
  ['care', /\b(complain\w*|complaint|concern|suggestion|report (a |an )?(problem|issue)|broken|not working|mjiit ?care|unfair|harass\w*|grievance)\b/i],
  ['emergency', /\b(emergency|urgent help|ambulance|999|accident|bleeding|chest pain|can'?t breathe|cannot breathe|unconscious|danger|police|suicid\w*|kill myself|hurt myself|overdose)\b/i],
  ['travel', /\b(travel|trip|fly|flight|go home|go back|abroad|holiday|vacation|leave (the )?country|outside malaysia|balik kampung)\b/i],
  ['fees', /\b(fee|fees|pay|payment|cost|price|how much|rm\s?\d+|payhub|invoice|fine)\b/i],
  ['collect', /\b(collect|collection|get (my )?passport back|passport back|returned?|how long does|when will i get)\b/i],
  ['submit', /\b(submit|submission|hand in|hand it in|counter)\b/i],
  ['documents', /\b(bring|documents?|checklist|prepare|photos?|copies|copy|blank pages?|requirements?|what do i need)\b/i],
  ['letters', /\b(letters?|verification|attendance|confirmation letter|status letter)\b/i],
  ['insurance', /\b(insurance|insurer|etiqa|great eastern|pacific|takaful|claim)\b/i],
  ['hospital', /\b(hospital|panel|deposit|admitted|specialist)\b/i],
  ['medical', /\b(sick|doctor|clinic|pku|health|medical|fever|ill|medicine|pharmacy|unwell|pain|injur\w*|care now)\b/i],
  ['passport', /\b(passport|blank pages?|validity|18 months)\b/i],
  ['renewal', /\b(renew|renewal|apply|deadline|expir\w*|special pass|late|student pass|start preparing|my dates?)\b/i],
  ['reminders', /\b(remind\w*|notification\w*|notify|alert\w*)\b/i],
  ['requests', /\b(book\w*|appointment|request\w*|representative|society|talk to (someone|a person)|ask a person|confirmed|status)\b/i],
  ['privacy', /\b(privacy|private|my data|personal data|safe|secure|who (can )?sees?|stored?|delete (my )?(data|account)|(ai|model|nhr|you) (see|read|know|keep|store)s?)\b/i],
  ['account', /\b(password|sign ?in|log ?in|log ?out|sign ?out|account|language|profile|matric number)\b/i],
  ['software', /\b(wifi|wi-fi|software|microsoft|office 365|matlab|spss|adobe|laptop|internet|utmdigital|it help)\b/i],
  ['library', /\b(library|study space|books)\b/i],
  ['academic', /\b(myutm|results|slip|registration|register|transcript|grades?|exam|course|courses|timetable|calendar|semester|handbook|withdraw|credit transfer|programme|program)\b/i],
  ['offices', /\b(office|hours|open|closed|where is|phone|contact|email|address|directions|utm international|utmi|isckl)\b/i],
  ['app', /\b(payung|this app|the app|an app|nhr|scan|roadmap|journey|settings|dashboard|home screen|install|offline|feedback|tick|mark (it )?(as )?done|what can you do|who are you|what are you|how do you work|(add|upload|enter|save|edit) (my )?(documents?|pass|passport|dates?|expiry|insurance))\b/i],
]

export function normalize(text: string): string {
  let s = text.normalize('NFKC').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim()
  for (const [re, to] of SYNONYMS) s = s.replace(re, (m) => `${m} ${to}`)
  return s
}

export function detectIntents(question: string): Intent[] {
  const s = normalize(question)
  return INTENT_WORDS.filter(([, re]) => re.test(s)).map(([i]) => i)
}

const SMALLTALK = /^(hi|hello|hey|salam|assalamualaikum|hai|good (morning|afternoon|evening)|yo|sup|selamat \w+)\b[\s!.?]*$/i
const THANKS = /^(thanks?|thank you|thx|ty|terima kasih|ok(ay)?|great|cool|nice|got it|noted|perfect)\b[\s!.?a-z]{0,20}$/i
const EXPLAIN = /\b(why|explain|what happens|what if|what would|difference|compare|versus|vs\.?|should i|is it (ok|okay|fine|possible|safe|better)|can i|could i|would it|do i have to|must i|am i allowed|what are my options|worried|confused|not sure|help me (understand|decide|plan))\b/i
const HOWTO = /\b(how (do|can|should|to|does)|steps?|process|procedure|guide|walk me through|what do i do|where do i start)\b/i
const PERSONAL = /\b(my (dates?|deadline|plan|pass|renewal|expiry|next step|progress)|when (should|do|must) i|how (many|long) (days|weeks) (do i|until)|am i (late|on time|ready))\b/i
const FOLLOW_UP = /^(and|also|what about|how about|so|then|but|ok so|and if|what if|is that|does that|is it|how much is it|where is it|when is it|why)\b|\b(it|that|this|those|them|there)\b/i

/** Plans worth remembering: travel, a deadline the student is worried about, starting the renewal. */
const GOALS: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/\b(?:fly|travel|go(?:ing)? (?:back )?home|trip|visit (?:my )?family)\b[^.?!]{0,40}?\b(in|on|during|this|next)\s+(january|february|march|april|may|june|july|august|september|october|november|december|the holidays?|the break|semester break|summer|winter|raya|chinese new year|eid)\b/i,
    (m) => `Planning to travel (${m[2]!.toLowerCase()})`],
  [/\b(?:fly|travel|go(?:ing)? (?:back )?home|trip)\b/i, () => 'Thinking about travelling'],
  [/\b(start(?:ing)?|begin(?:ning)?) (?:my |the )?renew\w*/i, () => 'Starting the student pass renewal'],
  [/\b(new|renew(?:ing)?|expir\w*) (?:my )?passport\b|\bpassport (?:is )?expir\w*/i, () => 'Sorting out a passport'],
  [/\bbank account\b/i, () => 'Opening a bank account'],
  [/\b(scholarship|internship)\b/i, (m) => `Needs a letter for a ${m[1]!.toLowerCase()}`],
]

export function goalOf(question: string): string | null {
  for (const [re, f] of GOALS) {
    const m = question.match(re)
    if (m) return f(m)
  }
  return null
}

const CLARIFY_RENEW = /^\s*(how (do|can) i )?renew(al)?\s*\??\s*$/i

export function understand(question: string, previous: Turn[] = []): Reading {
  const q = question.trim()
  let intents = detectIntents(q)
  const last = previous.at(-1)
  const short = q.split(/\s+/).length <= 7
  const followUp = Boolean(last && last.intents.length && FOLLOW_UP.test(q) && (short || intents.length === 0))
  // A follow-up inherits the topic of the last turn: "and how much is it?" after a renewal answer.
  if (followUp && last) intents = [...new Set([...intents, ...last.intents.filter((i) => i !== 'emergency')])]

  let kind: QuestionKind
  const personalAsk = PERSONAL.test(q)
  if (personalAsk && intents.length === 0) intents = ['renewal']
  if (intents.includes('emergency')) kind = 'emergency'
  else if (SMALLTALK.test(q)) kind = 'smalltalk'
  else if (THANKS.test(q)) kind = 'thanks'
  else if (personalAsk) kind = 'personal'
  else if (EXPLAIN.test(q)) kind = 'explain'
  else if (HOWTO.test(q)) kind = intents.includes('app') || intents.includes('reminders') || intents.includes('requests') || intents.includes('account') ? 'feature' : 'howto'
  else if (intents.includes('app')) kind = 'feature'
  else kind = 'fact'

  const clarify = CLARIFY_RENEW.test(q) && !followUp
    ? { question: 'Which renewal do you mean?', options: ['Renew my student pass', 'Renew my medical insurance', 'My passport is expiring'] }
    : null

  const topicWords = followUp && last ? ` ${last.q}` : ''
  return { kind, intents, followUp, expanded: normalize(q) + topicWords, goal: goalOf(q), clarify }
}

/** Questions a student usually asks next, by topic. Shown as tappable chips under an answer. */
const NEXT: Partial<Record<Intent, string[]>> = {
  renewal: ['What documents do I need?', 'How much does it cost?', 'Where do I submit?'],
  documents: ['How do I get the letters?', 'Why copy every passport page?', 'Where do I submit?'],
  fees: ['Where do I pay the RM30?', 'When does the EMGS invoice come?', 'What if I am late?'],
  submit: ['What are the counter hours?', 'What do I bring?', 'How long until I get my passport back?'],
  collect: ['Can I travel while it is processing?', 'When do I get my i-Kad?'],
  travel: ['How long does the passport take?', 'Who do I ask about travel?'],
  letters: ['How do I request a letter in Payung?', 'How long do letters take?'],
  insurance: ['What do I bring to a panel hospital?', 'Which hospitals are near campus?'],
  hospital: ['What do I bring to a panel hospital?', 'What if a claim is refused?'],
  medical: ['Is PKU open now?', 'Where do I go at night?'],
  passport: ['Do I copy all passport pages?', 'What if my passport is expiring?'],
  reminders: ['How do I test notifications?', 'What reminders will I get?'],
  requests: ['What does Requested mean?', 'When is UTM International open?'],
  academic: ['How do I register for courses?', 'Where is my timetable?'],
  app: ['How do I add my documents?', 'Is my data safe?'],
  privacy: ['Does the AI see my passport?', 'How do I download my data?'],
  account: ['I forgot my password', 'How do I change the language?'],
  offices: ['Is UTM International open now?', 'Where is the FAI office?'],
  care: ['How do I email MJIIT Care?', 'How do FAI students give feedback?'],
}

export function suggestionsFor(intents: Intent[], asked: string): string[] {
  const seen = asked.toLowerCase()
  const out: string[] = []
  for (const i of intents) for (const s of NEXT[i] ?? []) if (!out.includes(s) && !seen.includes(s.toLowerCase().slice(0, 18))) out.push(s)
  return out.slice(0, 3)
}
