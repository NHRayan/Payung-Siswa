// Author: Nahid Hasan Rayan (NHR)
'use client'
// Status = icon + word + colour, never colour alone. Hatch survives grayscale and forced-colors.
import { Check, CircleDashed } from 'lucide-react'
import { useTranslations } from 'next-intl'

export function StatusPill({ status }: { status: 'verified' | 'needs_verification' | 'draft' }) {
  const t = useTranslations('common')
  if (status === 'verified') {
    return (
      <span className="pill pill-verified">
        <Check size={14} strokeWidth={2} aria-hidden="true" />
        {t('verified')}
      </span>
    )
  }
  if (status === 'needs_verification') {
    return (
      <span className="pill pill-warn">
        <span className="hatch-chip" aria-hidden="true" />
        {t('needsVerification')}
      </span>
    )
  }
  return (
    <span className="pill pill-draft">
      <CircleDashed size={14} strokeWidth={1.5} aria-hidden="true" />
      {t('draft')}
    </span>
  )
}

export function OwnerChip({ owner, outlined = false }: { owner: 'S' | 'U' | 'E' | 'I'; outlined?: boolean }) {
  return (
    <span className={`owner-chip${outlined ? ' owner-chip-outline' : ''}`} aria-label={owner}>
      {owner}
    </span>
  )
}

/** Bidi-safe rule chip: mono, ltr-isolated. */
export function RuleChip({ id }: { id: string }) {
  return (
    <bdi dir="ltr" className="rule-chip">{id}</bdi>
  )
}
