// Author: Nahid Hasan Rayan (NHR)
// Mock-first: the seed data from @payung/contract/seed feeds MSW so the frontend is never blocked on the backend.

import {
  SEED_RULESET, SEED_OFFICES, SEED_TASKS, SEED_KIT, SEED_FAQ, SEED_SETTINGS,
} from '@payung/contract/seed'
import { buildKnowledgePack, buildSearchIndex } from '@payung/engine/search'
import { CONTRACT_VERSION } from '@payung/contract'
import type { Config, KitSnapshot, Locale } from '@payung/contract'

export const ruleset = SEED_RULESET
export const offices = SEED_OFFICES
export const tasks = SEED_TASKS
export const kit: KitSnapshot = { version: 1, publishedAt: SEED_RULESET.publishedAt, items: SEED_KIT }
export const faq = SEED_FAQ

export const knowledgePack = buildKnowledgePack({
  ruleSetVersion: ruleset.version, kitVersion: kit.version,
  rules: ruleset.rules, kit: kit.items, offices, tasks, faq,
})

export const config: Config = {
  contractVersion: CONTRACT_VERSION,
  releaseSha: process.env.RELEASE_SHA ?? 'dev',
  accountsRequired: (SEED_SETTINGS.accounts_required as boolean) ?? false,
  maintenance: false,
  telemetryEnabled: true,
  assistantMode: 'lite',
  locales: ['en', 'ms', 'zh-Hans', 'ar'],
  rtlLocales: ['ar'],
  ruleSetVersion: ruleset.version,
  kitVersion: kit.version,
  privacyVersion: (SEED_SETTINGS.privacy_version as string) ?? '2026-12-01',
  flags: (SEED_SETTINGS.flags as Record<string, boolean>) ?? { assistant: true, kit: true, contact: true, reminders: false },
}

export function searchIndex(locale: Locale) {
  return buildSearchIndex(locale, knowledgePack)
}
