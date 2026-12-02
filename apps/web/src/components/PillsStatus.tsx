// Author: Nahid Hasan Rayan (NHR)
// Server-safe status pill (no hooks) — same visual language as the client Pills.
import { Check, CircleDashed } from 'lucide-react'

export function StatusPill({ status }: { status: 'verified' | 'needs_verification' | 'draft' | string }) {
  const label =
    status === 'verified' ? 'Verified'
    : status === 'needs_verification' ? 'Needs verification'
    : status === 'draft' ? 'Draft'
    : status
  if (status === 'verified') {
    return (
      <span className="pill pill-verified">
        <Check size={14} strokeWidth={2} aria-hidden="true" />
        {label}
      </span>
    )
  }
  if (status === 'needs_verification') {
    return (
      <span className="pill pill-warn">
        <span className="hatch-chip" aria-hidden="true" />
        {label}
      </span>
    )
  }
  return (
    <span className="pill pill-draft">
      <CircleDashed size={14} strokeWidth={1.5} aria-hidden="true" />
      {label}
    </span>
  )
}

/** Server-safe rule chip: mono, ltr-isolated. */
export function RuleChipServer({ id }: { id: string }) {
  return <bdi dir="ltr" className="rule-chip">{id}</bdi>
}
