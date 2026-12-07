// Author: Nahid Hasan Rayan (NHR)
// Deterministic document-type detection from on-device OCR text.
// No image or OCR text is sent to an external service.
import type { DocKey } from './renewal'

export type DetectionConfidence = 'high' | 'medium' | 'low'

interface Rule {
  pattern: RegExp
  points: number
  evidence: string
}

const RULES: Record<DocKey, Rule[]> = {
  passport: [
    { pattern: /^\s*P[<«‹]/m, points: 12, evidence: 'Passport MRZ document code' },
    { pattern: /\bPASSPORT\b/, points: 8, evidence: 'Passport heading' },
    { pattern: /\bPASSPORT\s*(?:NO|NUMBER)\b/, points: 3, evidence: 'Passport number label' },
  ],
  student_pass: [
    { pattern: /\bSTUDENT[\s-]+PASS\b/, points: 12, evidence: 'Student pass heading' },
    { pattern: /\bPAS[\s-]+PELAJAR\b/, points: 12, evidence: 'Malay student pass heading' },
    { pattern: /\bSTUDENT[\s-]+(?:VISA|PERMIT)\b/, points: 9, evidence: 'Student visa or permit wording' },
    { pattern: /\bVISA[\s-]+PELAJAR\b/, points: 9, evidence: 'Malay student visa wording' },
    { pattern: /\bEDUCATION\s+MALAYSIA(?:\s+GLOBAL\s+SERVICES)?\b/, points: 4, evidence: 'Education Malaysia wording' },
    { pattern: /\bEMGS\b/, points: 2, evidence: 'EMGS reference' },
  ],
  insurance: [
    { pattern: /\bCERTIFICATE\s+OF\s+INSURANCE\b/, points: 12, evidence: 'Certificate of insurance heading' },
    { pattern: /\bINSURANCE\s+(?:POLICY|CERTIFICATE|COVER(?:AGE)?)\b/, points: 9, evidence: 'Insurance policy or coverage wording' },
    { pattern: /\bINSURANCE\b/, points: 6, evidence: 'Insurance wording' },
    { pattern: /\bTAKAFUL\b/, points: 6, evidence: 'Takaful wording' },
    { pattern: /\bPOLICY\s*(?:NO|NUMBER)\b/, points: 3, evidence: 'Policy number label' },
    { pattern: /\bINSURED\b/, points: 2, evidence: 'Insured-person wording' },
    { pattern: /\bPREMIUM\b/, points: 1, evidence: 'Premium wording' },
  ],
  ikad: [
    { pattern: /\bI[\s-]?KAD\b/, points: 12, evidence: 'i-Kad heading' },
    { pattern: /\bIMMIGRATION\s+(?:IDENTITY|IDENTIFICATION)\s+CARD\b/, points: 10, evidence: 'Immigration identity card wording' },
    { pattern: /\bKAD\s+IMIGRESEN\b/, points: 10, evidence: 'Malay immigration card wording' },
    { pattern: /\bJABATAN\s+IMIGRESEN\b/, points: 2, evidence: 'Immigration Department wording' },
    { pattern: /\bIDENTITY\s+CARD\b/, points: 2, evidence: 'Identity card wording' },
  ],
}

export interface DocumentDetection {
  type: DocKey | null
  confidence: DetectionConfidence
  score: number
  margin: number
  evidence: string[]
  scores: Record<DocKey, number>
}

const KEYS: DocKey[] = ['passport', 'student_pass', 'insurance', 'ikad']

/**
 * Returns a type only when the leading evidence is sufficiently strong and distinct.
 * A close match is deliberately reported as unknown so the student can choose.
 */
export function detectDocumentType(text: string): DocumentDetection {
  const normalized = text.toUpperCase().replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ')
  const scores = {} as Record<DocKey, number>
  const evidence = {} as Record<DocKey, string[]>

  for (const key of KEYS) {
    let score = 0
    const matched: string[] = []

    for (const rule of RULES[key]) {
      if (rule.pattern.test(normalized)) {
        score += rule.points
        matched.push(rule.evidence)
      }
    }

    scores[key] = score
    evidence[key] = matched
  }

  const ranked = KEYS
    .map((key) => ({ key, score: scores[key] }))
    .sort((a, b) => b.score - a.score)

  const best = ranked[0]!
  const second = ranked[1]!
  const margin = best.score - second.score
  const type = best.score >= 6 && margin >= 5 ? best.key : null
  const confidence: DetectionConfidence =
    type === null ? 'low'
      : best.score >= 10 && margin >= 6 ? 'high'
        : 'medium'

  return {
    type,
    confidence,
    score: best.score,
    margin,
    evidence: type ? evidence[type] : [],
    scores,
  }
}