// Author: Nahid Hasan Rayan (NHR)
'use client'
// Lite matcher: pure client-side answer assembly from the knowledge pack. No model, no network on ask.
import { pick as pickStrict, type AssistantReplyLite, type KnowledgePack, type Locale, type Localized, type Rule } from '@payung/contract'

/** Locale-tolerant wrapper so callers can pass the next-intl locale string directly. */
const pick = (text: Localized, locale: string): string => pickStrict(text, locale as Locale)

export interface MatchOptions {
  context?: { type: string; expiry: string; applyBy: string | null; daysBeforeExpiry: number }
}

const INTENT_RULES: Array<{ intent: string; match: RegExp; rules: string[] }> = [
  { intent: 'apply_by', match: /\b(apply|applying|mohon|申请|قدّم|قدم)\b.*\b(when|date|bila|tarikh|什么时候|متى|موعد)\b|\b(when|bila|متى|何时|什么时候)\b.*\b(apply|mohon|apply by)\b|\bapply[- ]by\b/i, rules: ['R01'] },
  { intent: 'fine', match: /\b(fine|denda|fine band|罚款|罚|غرامة)\b/i, rules: ['R02', 'R03'] },
  { intent: 'hand_in', match: /\b(hand in|hand-in|serah|递交|سليم|تسليم)\b.*\b(passport|pasport|护照|جواز)\b|\bpassport\b.*\b(hand|serah|give)\b/i, rules: ['R04'] },
  { intent: 'passport_validity', match: /\bpassport\b.*\b(valid|renew|months|sah|更新|有效期)\b/i, rules: ['R06'] },
  { intent: 'insurance_window', match: /\b(insurance|insurans|i-kad|kad|保险|تأمين)\b/i, rules: ['R07'] },
  { intent: 'medical', match: /\b(medical|check-?up|kesihatan|体检|فحص)\b/i, rules: ['R05'] },
  { intent: 'expired', match: /\b(expired|tamat|过期|انته)\b/i, rules: ['R08'] },
  { intent: 'office', match: /\b(office|pejabat|办公室|مكتب)\b/i, rules: [] },
]

function rulesById(pack: KnowledgePack): Map<string, Rule> {
  return new Map(pack.rules.map((r) => [r.id, r]))
}

function searchKit(pack: KnowledgePack, locale: string, q: string): { title: string; target: string } | null {
  const needle = q.toLowerCase().trim()
  if (!needle) return null
  for (const k of pack.kit) {
    const syn = k.synonyms as Record<string, string[] | undefined>
    const hay = `${pick(k.title, locale)} ${pick(k.summary, locale)} ${syn[locale] ?? ''} ${syn.en ?? ''}`.toLowerCase()
    if (hay.includes(needle.split(/\s+/)[0])) {
      return { title: pick(k.title, locale), target: `/kit/${k.id}` }
    }
  }
  return null
}

function officeOption(pack: KnowledgePack, locale: string): { title: string; target: string } | null {
  const first = pack.offices.find((o) => o.status === 'needs_verification') ?? pack.offices[0]
  if (!first) return null
  return { title: `${pick(first.name, locale)} — ${first.building ?? ''}`.trim(), target: `/offices/${first.id}` }
}

/** Assemble a lite reply from the pack. Never guesses; unverified facts flag the reply. */
export function matchKnowledge(query: string, pack: KnowledgePack, locale: string, opts: MatchOptions = {}): AssistantReplyLite {
  const rules = rulesById(pack)
  const hit = INTENT_RULES.find((r) => r.match.test(query))

  if (!hit) {
    const guide = searchKit(pack, locale, query)
    const office = officeOption(pack, locale)
    return {
      mode: 'lite',
      answer: locale === 'en'
        ? 'NHR is not sure what you are asking. These may help.'
        : locale === 'ms'
          ? 'NHR tidak pasti apa yang anda tanya. Ini mungkin membantu.'
          : locale === 'zh-Hans'
            ? 'NHR 不确定你在问什么。这些可能有帮助。'
            : 'NHR غير متأكد من سؤالك. قد يساعدك هذا.',
      verified: true,
      sources: [],
      options: ([guide, office].filter(Boolean) as { title: string; target: string }[]).map((o) => ({ label: o.title, target: o.target })),
      navigate: null,
    }
  }

  // Office questions are navigation, not rules.
  if (hit.intent === 'office') {
    const office = officeOption(pack, locale)
    return {
      mode: 'lite',
      answer: pick(pack.offices[0]?.name ?? { en: 'The office' }, locale) + (pack.offices[0]?.building ? ` · ${pack.offices[0].building}` : ''),
      verified: true,
      sources: [],
      options: [],
      navigate: office?.target ?? null,
    }
  }

  const cited = hit.rules.map((id) => rules.get(id)).filter(Boolean) as Rule[]
  const verified = cited.length > 0 && cited.every((r) => r.status === 'verified')
  const unverifiedLine = cited.some((r) => r.status === 'needs_verification')

  let answer = ''
  if (hit.intent === 'apply_by' && opts.context?.applyBy) {
    const { applyBy, daysBeforeExpiry, expiry } = opts.context
    answer = ({
      en: `Your apply-by date is ${applyBy} — ${daysBeforeExpiry} days before your pass expires on ${expiry}.`,
      ms: `Tarikh mohon anda ialah ${applyBy} — ${daysBeforeExpiry} hari sebelum pas tamat pada ${expiry}.`,
      'zh-Hans': `你的申请截止日是 ${applyBy} — 准证 ${expiry} 到期前 ${daysBeforeExpiry} 天。`,
      ar: `موعد التقديم لديك هو ${applyBy} — قبل ${daysBeforeExpiry} يومًا من انتهاء تصريحك في ${expiry}.`,
    } as Record<string, string>)[locale] ?? applyBy
  } else if (cited.length) {
    answer = cited.map((r) => `${pick(r.title, locale)}. ${pick(r.summary, locale)}`).join(' ')
  } else {
    answer = locale === 'en' ? 'NHR is not sure. These may help.' : 'NHR'
  }

  if (unverifiedLine) {
    answer += locale === 'en'
      ? ' This rule is not yet verified.'
      : locale === 'ms'
        ? ' Peraturan ini belum disahkan.'
        : locale === 'zh-Hans'
          ? ' 该规则尚未核实。'
          : ' هذه القاعدة لم تُتحقق بعد.'
  }

  const sources = cited
    .filter((r) => r.source)
    .map((r) => ({ title: r.id, url: r.source as string }))
  const guide = searchKit(pack, locale, hit.rules[0] === 'R01' ? 'renewal' : query)
  const office = officeOption(pack, locale)
  const options: { label: string; target: string }[] = []
  if (guide) options.push({ label: guide.title, target: guide.target })
  if (office) options.push({ label: office.title, target: office.target })

  return { mode: 'lite', answer, verified, sources, options, navigate: null }
}
