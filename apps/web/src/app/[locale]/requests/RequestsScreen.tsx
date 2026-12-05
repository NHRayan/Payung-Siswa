// Author: Nahid Hasan Rayan (NHR)
'use client'
// One inbox for visits, questions and letters, with each status in words.
import { useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { CalendarClock, MessageSquareText, FileText, Plus, ChevronRight } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { StatusChip } from '@/components/canopy/Canopy'
import { useCases, useAppointments, kindOf, shownStatus, STATUS_TONE, errorKey, type Kind } from '@/lib/requests'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

const ICON: Record<Kind, typeof FileText> = { appointment: CalendarClock, question: MessageSquareText, letter: FileText }
const FILTERS = ['all', 'appointment', 'question', 'letter'] as const

export function RequestsScreen() {
  const t = useTranslations('requests')
  const locale = useLocale()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  const cases = useCases()
  const appts = useAppointments()
  const when = (iso: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(iso))

  const items = (cases.data ?? [])
    .map((c) => ({ c, kind: kindOf(c), appt: (appts.data ?? []).find((a) => a.ref === c.ref) }))
    .filter((x) => filter === 'all' || x.kind === filter)

  return (
    <div className={ws.page}>
      <header className={ws.head}>
        <div className={ws.headText}>
          <h1 className={ws.title}>{t('title')}</h1>
          <p className={ws.lead}>{t('lead')}</p>
        </div>
        <Link href="/requests/new" className={ws.btnPrimary}><Plus size={16} aria-hidden="true" />{t('new')}</Link>
      </header>

      <div className={s.filters} role="group" aria-label={t('filterLabel')}>
        {FILTERS.map((f) => (
          <button key={f} type="button" className={s.filter} aria-pressed={filter === f} onClick={() => setFilter(f)}>{t(`filter.${f}`)}</button>
        ))}
      </div>

      {cases.isLoading ? (
        <p className={ws.cardSub} role="status">{t('loading')}</p>
      ) : cases.error ? (
        <div className={s.empty}>
          <p>{t(`errors.${errorKey(cases.error)}`)}</p>
          {errorKey(cases.error) === 'signin' && <Link href="/sign-in?mode=signin" className={ws.btnPrimary}>{t('signIn')}</Link>}
        </div>
      ) : items.length === 0 ? (
        <div className={s.empty}>
          <p>{filter === 'all' ? t('empty') : t('emptyFilter')}</p>
          <Link href="/requests/new" className={ws.btnPrimary}><Plus size={16} aria-hidden="true" />{t('new')}</Link>
        </div>
      ) : (
        <ul className={s.list}>
          {items.map(({ c, kind, appt }) => {
            const Icon = ICON[kind]
            const st = shownStatus(c.status, appt)
            return (
              <li key={c.id}>
                <Link href={`/requests/${c.id}`} className={s.item}>
                  <span className={s.itemIcon} aria-hidden="true"><Icon size={20} strokeWidth={1.75} /></span>
                  <span className={s.itemTop}>
                    <span className={s.itemTitle}>{c.subject}</span>
                    <StatusChip tone={STATUS_TONE[st]}>{t(`status.${st}`)}</StatusChip>
                  </span>
                  <span className={s.itemMeta}>
                    <span className={s.mono} dir="ltr">{c.ref}</span>
                    <span>{t(`kind.${kind}`)}</span>
                    <span>{appt?.startsAt ? when(appt.startsAt) : when(c.updatedAt)}</span>
                    <ChevronRight size={14} aria-hidden="true" className={s.chev} />
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
