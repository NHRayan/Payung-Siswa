// Author: Nahid Hasan Rayan (NHR)
'use client'
// Pieces shared by the Academic overview and its section pages: a link row that says what kind
// of document it opens, and the free-software grid.
import { useTranslations } from 'next-intl'
import { ArrowUpRight, ChevronRight, FileText, FileSignature, Globe, KeyRound, BookOpen, Image as ImageIcon, Sparkles } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { SOFTWARE, SOFTWARE_URL, type AcademicLink, type LinkKind } from '@/lib/campus'
import { act } from '@/lib/usage'
import s from '@/styles/academic.module.css'

export const KIND_ICON: Record<LinkKind, typeof FileText> = { app: Sparkles, portal: KeyRound, form: FileSignature, pdf: FileText, guide: BookOpen, web: Globe, image: ImageIcon }

export function LinkRow({ l }: { l: AcademicLink }) {
  const t = useTranslations('academic')
  const Icon = KIND_ICON[l.kind]
  const body = (
    <>
      <span className={s.rowIcon} data-kind={l.kind}><Icon size={18} strokeWidth={1.75} aria-hidden="true" /></span>
      <span className={s.rowText}>
        <span className={s.rowTitle}>{t(`links.${l.key}.title`)}</span>
        <span className={s.rowSub}>{t(`links.${l.key}.sub`)}</span>
      </span>
      <span className={s.kind}>{t(`kinds.${l.kind}`)}</span>
      {l.inApp ? <ChevronRight size={18} aria-hidden="true" className={s.go} /> : <ArrowUpRight size={18} aria-hidden="true" className={s.go} />}
    </>
  )
  return l.inApp
    ? <Link href={l.url} className={`${s.row} ${s.inApp}`} onClick={() => act(`academic_${l.key}`)}>{body}</Link>
    : <a href={l.url} target="_blank" rel="noopener noreferrer" className={s.row} onClick={() => act(`academic_${l.key}`)}>{body}<span className="sr-only">{t('opensNew')}</span></a>
}

export function SoftwareGrid() {
  const t = useTranslations('academic.software')
  return (
    <>
      <div className={s.softGrid}>
        {SOFTWARE.map((k) => (
          <a key={k} href={SOFTWARE_URL} target="_blank" rel="noopener noreferrer" className={s.soft} onClick={() => act(`software_${k}`)}>
            <span className={s.softMark} aria-hidden="true">{t(`items.${k}.name`).slice(0, 1)}</span>
            <b>{t(`items.${k}.name`)}</b>
            <small>{t(`items.${k}.note`)}</small>
          </a>
        ))}
      </div>
      <a href={SOFTWARE_URL} target="_blank" rel="noopener noreferrer" className={s.apply}>{t('apply')}<ArrowUpRight size={16} aria-hidden="true" /></a>
    </>
  )
}
