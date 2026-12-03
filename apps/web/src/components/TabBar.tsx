// Author: Nahid Hasan Rayan (NHR)
'use client'
// Bottom tab bar: 4 tabs, labels always visible, safe-area aware. Hidden at 1024px+ (sidebar takes over).
// Dates lives inside Plan; NHR is a header button, never a tab.
import { CircleHelp, Map, User, Umbrella, CalendarDays, Settings, Home, FileText } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Link, usePathname } from '@/i18n/navigation'

export function TabBar() {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const current = pathname.split('/')[1] ?? 'check'

  const tabs = [
    { href: '/check', label: t('check'), Icon: Umbrella, key: 'check' },
    { href: '/plan', label: t('plan'), Icon: Map, key: 'plan' },
    { href: '/help', label: t('help'), Icon: CircleHelp, key: 'help' },
    { href: '/me', label: t('me'), Icon: User, key: 'me' },
  ] as const

  return (
    <nav className="tabbar" aria-label="Primary">
      {tabs.map(({ href, label, Icon, key }) => (
        <Link key={key} href={href} className="tab" aria-current={current === key ? 'page' : undefined}>
          <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  )
}

// Desktop sidebar: the same four entries + Dates + Settings.
export function Sidebar() {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const current = pathname.split('/')[1] ?? 'check'
  const items = [
    { href: '/home', label: t('home'), Icon: Home, key: 'home' },
    { href: '/check', label: t('check'), Icon: Umbrella, key: 'check' },
    { href: '/plan', label: t('plan'), Icon: Map, key: 'plan' },
    { href: '/documents', label: t('documents'), Icon: FileText, key: 'documents' },
    { href: '/appointments', label: t('appointments'), Icon: CalendarDays, key: 'appointments' },
    { href: '/help', label: t('help'), Icon: CircleHelp, key: 'help' },
    { href: '/me', label: t('me'), Icon: User, key: 'me' },
    { href: '/rules', label: t('rules'), Icon: CalendarDays, key: 'rules' },
    { href: '/me/settings', label: t('settings'), Icon: Settings, key: 'settings' },
  ] as const

  return (
    <nav className="sidebar" aria-label="Primary">
      <Link href="/" className="wordmark" style={{ padding: '0 12px 16px', marginBottom: 8 }}>
        <Umbrella size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: 'var(--brand)' }} />
        Payung
      </Link>
      {items.map(({ href, label, Icon, key }) => (
        <Link key={key} href={href} aria-current={current === key ? 'page' : undefined} style={{ gap: 10 }}>
          <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  )
}
