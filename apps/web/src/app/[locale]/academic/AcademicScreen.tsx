// Author: Nahid Hasan Rayan (NHR)
'use client'
// Academic hub: this semester, getting things done, guides, free software and people, one search.
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Search, ExternalLink, ChevronRight } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { useStore } from '@/lib/useStore'
import { ACADEMIC, SOFTWARE, SOFTWARE_URL, OLDER_HANDBOOKS } from '@/lib/campus'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

export function AcademicScreen() {
  const t = useTranslations('academic')
  const tp = useTranslations('onboard.programmes')
  const { profile } = useStore()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const match = (key: string) => !needle || `${t(`links.${key}.title`)} ${t(`links.${key}.sub`)}`.toLowerCase().includes(needle)

  return (
    <div className={ws.page}>
      <header className={ws.headText}>
        <span className={ws.kicker}>{profile ? `${profile.programme} · ${tp(profile.programme)}` : t('kicker')}</span>
        <h1 className={ws.title}>{t('title')}</h1>
        <div className={s.search}>
          <Search size={18} aria-hidden="true" />
          <label htmlFor="aq" className="sr-only">{t('search')}</label>
          <input id="aq" type="search" className={s.input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} />
        </div>
      </header>

      <div className={ws.grid}>
        {ACADEMIC.map(({ section, links }) => {
          const shown = links.filter((l) => match(l.key) && (!l.newStudents || profile?.stage !== 'continuing'))
          if (!shown.length) return null
          return (
            <section key={section} className={ws.card} aria-labelledby={`sec-${section}`}>
              <h2 id={`sec-${section}`} className={ws.cardTitle}>{t(`sections.${section}`)}</h2>
              <ul className={s.links}>
                {shown.map((l) => (
                  <li key={l.key}>
                    {l.inApp ? (
                      <Link href={l.url} className={`${s.link} ${s.highlight}`}>
                        <span className={s.linkText}><span className={s.linkTitle}>{t(`links.${l.key}.title`)}</span><span className={s.linkSub}>{t(`links.${l.key}.sub`)}</span></span>
                        <ChevronRight size={18} aria-hidden="true" className={`${s.linkIcon} ${ws.flip}`} />
                      </Link>
                    ) : (
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className={s.link}>
                        <span className={s.linkText}><span className={s.linkTitle}>{t(`links.${l.key}.title`)}</span><span className={s.linkSub}>{t(`links.${l.key}.sub`)}</span></span>
                        <ExternalLink size={16} aria-hidden="true" className={s.linkIcon} />
                        <span className="sr-only">{t('opensNew')}</span>
                      </a>
                    )}
                  </li>
                ))}
              </ul>
              {section === 'guides' && !needle && (
                <details className={s.older}>
                  <summary>{t('older')}</summary>
                  <ul className={s.links}>
                    {OLDER_HANDBOOKS.map(([y, url]) => (
                      <li key={y}><a href={url} target="_blank" rel="noopener noreferrer" className={s.link}><span className={s.linkText}><span className={s.linkTitle}>{t('handbookYear', { year: y })}</span></span><ExternalLink size={16} aria-hidden="true" className={s.linkIcon} /></a></li>
                    ))}
                  </ul>
                </details>
              )}
            </section>
          )
        })}

        {(!needle || 'software'.includes(needle) || t('software.title').toLowerCase().includes(needle)) && (
          <section className={`${ws.card} ${ws.span}`} aria-labelledby="sw">
            <div className={ws.cardHead}>
              <h2 id="sw" className={ws.cardTitle}>{t('software.title')}</h2>
              <a href={SOFTWARE_URL} target="_blank" rel="noopener noreferrer" className={ws.linkBtn}>{t('software.apply')}<ExternalLink size={14} aria-hidden="true" /></a>
            </div>
            <p className={ws.cardSub}>{t('software.lead')}</p>
            <div className={s.softGrid}>
              {SOFTWARE.map((k) => <div key={k} className={s.soft}>{t(`software.items.${k}.name`)}<small>{t(`software.items.${k}.note`)}</small></div>)}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
