// Author: Nahid Hasan Rayan (NHR)
'use client'
// One type of academic document on its own page: semester links, forms, guides and handbooks,
// free software, or people to contact.
import { useTranslations } from 'next-intl'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { useStore } from '@/lib/useStore'
import { ACADEMIC, ACADEMIC_SECTIONS, OLDER_HANDBOOKS, forFaculty, type AcademicSection } from '@/lib/campus'
import { facultyOf } from '@/lib/faculty'
import { LinkRow, SoftwareGrid } from '../AcademicParts'
import { SECTION_ICON } from '../AcademicScreen'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/academic.module.css'

export function SectionScreen({ section }: { section: AcademicSection }) {
  const t = useTranslations('academic')
  const { profile } = useStore()
  const Icon = SECTION_ICON[section]
  const faculty = facultyOf(profile?.programme)
  const links = (ACADEMIC.find((a) => a.section === section)?.links ?? []).filter(forFaculty(faculty)).filter((l) => !l.newStudents || profile?.stage !== 'continuing')

  return (
    <div className={ws.page}>
      <Link href="/academic" className={s.back}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('title')}</Link>
      <header className={s.hero} data-sec={section}>
        <div className={s.heroText}>
          <span className={s.sectionIcon} aria-hidden="true"><Icon size={24} strokeWidth={1.6} /></span>
          <h1 className={s.title}>{t(`sections.${section}`)}</h1>
          <p className={s.lead}>{t(`sectionLead.${section}`)}</p>
        </div>
      </header>

      <section className={s.panel}>
        {section === 'software' ? (
          <>
            <p className={s.panelLead}>{t('software.lead')}</p>
            <SoftwareGrid />
          </>
        ) : (
          <ul className={s.rows}>{links.map((l) => <li key={l.key}><LinkRow l={l} /></li>)}</ul>
        )}
        {section === 'guides' && faculty === 'MJIIT' && (
          <details className={s.older}>
            <summary>{t('older')}</summary>
            <ul className={s.rows}>
              {OLDER_HANDBOOKS.map(([y, url]) => (
                <li key={y}><a href={url} target="_blank" rel="noopener noreferrer" className={s.row}><span className={s.rowText}><span className={s.rowTitle}>{t('handbookYear', { year: y })}</span></span><span className={s.kind}>{t('kinds.pdf')}</span><ArrowUpRight size={18} aria-hidden="true" className={s.go} /></a></li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <nav className={s.others} aria-label={t('browse')}>
        {ACADEMIC_SECTIONS.filter((x) => x !== section).map((x) => {
          const I = SECTION_ICON[x]
          return <Link key={x} href={`/academic/${x}`} className={s.otherChip}><I size={16} aria-hidden="true" />{t(`sections.${x}`)}</Link>
        })}
      </nav>
      <p className={s.note}>{t('note')}</p>
    </div>
  )
}
