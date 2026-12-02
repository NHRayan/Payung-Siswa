// Author: Nahid Hasan Rayan (NHR)
import type { RuleSet } from '@payung/contract'
import { SEED_RULESET } from '@payung/contract/seed'

export const TODAY = '2026-12-01'
export const SEED: RuleSet = SEED_RULESET

/** Every rule and window verified, every conflict resolved. Used to prove the ok path. */
export const VERIFIED: RuleSet = {
  ...SEED_RULESET,
  rules: SEED_RULESET.rules.map((r) => ({ ...r, status: 'verified' as const, source: 'test fixture', verifiedAt: '2026-12-01' })),
  fineWindows: SEED_RULESET.fineWindows.map((w) => ({ ...w, status: 'verified' as const })),
  conflicts: SEED_RULESET.conflicts.map((c) => ({ ...c, status: 'resolved' as const })),
}
