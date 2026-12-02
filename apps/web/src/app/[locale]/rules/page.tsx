// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { pick } from '@payung/contract'
import { apiServer } from '@/lib/serverData'
import { RuleChipServer, StatusPill } from '@/components/PillsStatus'
import { RulesList } from './RulesList'
import { BackLink } from '@/components/BackLink'

// The credibility spine. Deliberately plain: one row per rule, tap → anchored detail.
export default async function RulesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const ruleset = await apiServer.rules()
  const openConflicts = ruleset.conflicts.filter((c) => c.status === 'open')
  const rules = ruleset.rules.map((rule) => ({
    id: rule.id,
    title: pick(rule.title, locale as 'en'),
    summary: pick(rule.summary, locale as 'en'),
    status: rule.status,
    source: rule.source,
    verifiedAt: rule.verifiedAt,
  }))
  const conflicts = openConflicts.map((c) => ({
    id: c.id,
    title: pick(c.title, locale as 'en'),
    affects: c.affects,
  }))
  const windows = ruleset.fineWindows.map((w) => ({
    id: w.id, band: w.band, minDays: w.minDays, maxDays: w.maxDays, fineMyr: w.fineMyr, ruleId: w.ruleId,
  }))

  return (
    <div className="content">
      <BackLink href="/check" />
      <h1 className="t-h1" style={{ marginBottom: 16 }}>Rules we check</h1>
      <RulesList rules={rules} conflicts={conflicts} windows={windows} />
    </div>
  )
}

