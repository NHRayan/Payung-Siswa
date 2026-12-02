// Author: Nahid Hasan Rayan (NHR)
import type { HandInResult, RuleSet } from '@payung/contract'

/** Conflict C2: both 50% and 90% are quoted. This function reports both and never picks one. */
export function passportHandIn(emgsPercent: number, rs: RuleSet): HandInResult {
  if (!Number.isInteger(emgsPercent) || emgsPercent < 0 || emgsPercent > 100) throw new RangeError('emgsPercent must be 0 to 100')
  const [a, b] = rs.constants.handInCandidates as [number, number]
  return {
    resolved: false,
    status: 'needs_verification',
    conflict: 'C2',
    emgsPercent,
    candidates: [
      { thresholdPercent: a, reached: emgsPercent >= a },
      { thresholdPercent: b, reached: emgsPercent >= b },
    ],
  }
}
