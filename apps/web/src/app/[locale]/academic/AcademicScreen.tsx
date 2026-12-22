// Author: Nahid Hasan Rayan (NHR)
'use client'
// Academic hub. The four things students open most come first, then one card per type of document
// (semester, forms, guides, software, people), each with its own page. One search finds anything.
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Search, CalendarDays, FileSignature, BookOpen, Laptop, Users, ArrowRight, Sparkles, KeyRound, Clock } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { useStore } from '@/lib/useStore'
import { ACADEMIC, ACADEMIC_QUICK, ACADEMIC_SECTIONS, ALL_ACADEMIC_LINKS, SOFTWARE, forFaculty, type AcademicSection } from '@/lib/campus'
import { facultyOf } from '@/lib/faculty'
import { LinkRow } from './AcademicParts'
import { act } from '@/lib/usage'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/academic.module.css'

export const SECTION_ICON: Record<AcademicSection, typeof BookOpen> = { semester: CalendarDays, forms: FileSignature, guides: BookOpen, software: Laptop, people: Users }
const QUICK_ICON: Record<string, typeof BookOpen> = { letter: Sparkles, register: KeyRound, timetable: Clock, calendar: CalendarDays, faiDates: Clock, faiCalendar: CalendarDays }

export function AcademicScreen() {
  const t = useTranslations('academic')
  const tp = useTranslations('onboard.programmes')
  const { profile } = useStore()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const faculty = facultyOf(profile?.programme)
  const visible = ALL_ACADEMIC_LINKS.filter(forFaculty(faculty)).filter((l) => !l.newStudents || profile?.stage !== 'continuing')
  const results = needle ? visible.filter((l) => `${t(`links.${l.key}.title`)} ${t(`links.${l.key}.sub`)} ${t(`kinds.${l.kind}`)}`.toLowerCase().includes(needle)) : []
  const count = (sec: AcademicSection) => (sec === 'software' ? SOFTWARE.length : ACADEMIC.find((a) => a.section === sec)?.links.filter((l) => visible.includes(l)).length ?? 0)

  return (
    <div className={ws.page}>
      <header className={s.hero}>
        <div className={s.heroText}>
          <span className={s.kicker}>{profile ? `${profile.programme} · ${tp(profile.programme)}` : t('kicker')}</span>
          <h1 className={s.title}>{t('title')}</h1>
          <p className={s.lead}>{t('lead')}</p>
        </div>
        <div className={s.search}>
          <Search size={18} aria-hidden="true" />
          <label htmlFor="aq" className="sr-only">{t('search')}</label>
          <input id="aq" type="search" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => needle && act('academic_search')} placeholder={t('search')} />
        </div>
      </header>

      {needle ? (
        <section className={s.panel} aria-live="polite">
          <h2 className={s.panelTitle}>{t('results', { n: results.length })}</h2>
          {results.length ? <ul className={s.rows}>{results.map((l) => <li key={l.key}><LinkRow l={l} /></li>)}</ul> : <p className={s.empty}>{t('noResults')}</p>}
        </section>
      ) : (
        <>
          <ul className={s.quick} aria-label={t('quickTitle')}>
            {ACADEMIC_QUICK[faculty].map((k) => {
              const l = visible.find((x) => x.key === k)
              if (!l) return null
              const Icon = QUICK_ICON[k] ?? BookOpen
              const inner = (<><span className={s.quickIcon}><Icon size={22} strokeWidth={1.6} aria-hidden="true" /></span><b>{t(`links.${k}.title`)}</b><small>{t(`links.${k}.sub`)}</small></>)
              return (
                <li key={k}>
                  {l.inApp
                    ? <Link href={l.url} className={`${s.quickCard} ${s.quickPrimary}`} onClick={() => act(`academic_${k}`)}>{inner}</Link>
                    : <a href={l.url} target="_blank" rel="noopener noreferrer" className={s.quickCard} onClick={() => act(`academic_${k}`)}>{inner}<span className="sr-only">{t('opensNew')}</span></a>}
                </li>
              )
            })}
          </ul>

          <h2 className={s.sectionHead}>{t('browse')}</h2>
          <ul className={s.sections}>
            {ACADEMIC_SECTIONS.map((sec) => {
              const Icon = SECTION_ICON[sec]
              const links = ACADEMIC.find((a) => a.section === sec)?.links.filter((l) => visible.includes(l)) ?? []
              return (
                <li key={sec}>
                  <Link href={`/academic/${sec}`} className={s.sectionCard} data-sec={sec}>
                    <span className={s.sectionTop}>
                      <span className={s.sectionIcon}><Icon size={22} strokeWidth={1.6} aria-hidden="true" /></span>
                      <span className={s.count}>{t('count', { n: count(sec) })}</span>
                    </span>
                    <b>{t(`sections.${sec}`)}</b>
                    <small>{t(`sectionLead.${sec}`)}</small>
                    <span className={s.peek}>
                      {(sec === 'software' ? SOFTWARE.slice(0, 3).map((k) => t(`software.items.${k}.name`)) : links.slice(0, 3).map((l) => t(`links.${l.key}.title`))).join(' · ')}
                    </span>
                    <span className={s.open}>{t('open')}<ArrowRight size={16} aria-hidden="true" className={ws.flip} /></span>
                  </Link>
                </li>
              )
            })}
          </ul>
          <p className={s.note}>{t('note')}</p>
        </>
      )}
    </div>
  )
}
