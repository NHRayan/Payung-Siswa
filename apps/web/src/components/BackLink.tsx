// Author: Nahid Hasan Rayan (NHR)
'use client'
// Back link used on detail pages (kit guide, office). Locale-aware, no full reload.
import { ArrowLeft } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'

export function BackLink({ href }: { href: '/help' | '/kit' | '/offices' | '/plan' | '/me' | '/check' | '/rules' }) {
  const t = useTranslations('nav')
  return (
    <Link href={href} className="t-small" style={{ color: 'var(--brand)', display: 'inline-flex', alignItems: 'center', gap: 4, marginBottom: 12 }}>
      <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
      {t('back')}
    </Link>
  )
}
