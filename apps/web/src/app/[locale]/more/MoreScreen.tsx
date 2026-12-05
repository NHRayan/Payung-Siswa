// Author: Nahid Hasan Rayan (NHR)
'use client'
// Phone "More": everything that is not one of the four main tabs.
import { useTranslations } from 'next-intl'
import { GraduationCap, FileText, Building2, Stethoscope, Settings, MessageSquareHeart, ScrollText, Route, ShieldCheck } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { SiteCredit } from '@/components/site/SiteCredit'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

const ITEMS = [
  ['academic', '/academic', GraduationCap], ['documents', '/documents', FileText], ['offices', '/offices', Building2],
  ['medical', '/medical', Stethoscope], ['ready', '/plan/ready', Route], ['settings', '/me/settings', Settings],
  ['feedback', '/feedback', MessageSquareHeart], ['terms', '/terms', ScrollText], ['privacy', '/privacy', ShieldCheck],
] as const

export function MoreScreen() {
  const t = useTranslations('more')
  return (
    <div className={ws.page}>
      <h1 className={ws.title}>{t('title')}</h1>
      <nav aria-label={t('title')} className={s.moreGrid}>
        {ITEMS.map(([k, href, Icon]) => (
          <Link key={k} href={href} className={s.moreItem}>
            <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
            <b>{t(`items.${k}.title`)}</b>
            <small>{t(`items.${k}.sub`)}</small>
          </Link>
        ))}
      </nav>
      <SiteCredit />
    </div>
  )
}
