// Author: Nahid Hasan Rayan (NHR)
'use client'
// Onboarding step: add each document by scanning it on the phone or typing its dates.
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowRight, ScanLine, PencilLine, Lock, IdCard, BookOpen, ShieldPlus, CreditCard, Check } from 'lucide-react'
import { isValidDay } from '@payung/engine'
import { Link, useRouter } from '@/i18n/navigation'
import { StatusChip } from '@/components/canopy/Canopy'
import { useStore } from '@/lib/useStore'
import { upsertObligation } from '@/lib/repo'
import { act } from '@/lib/usage'
import { ALL_DOCS, REQUIRED_DOCS, findDoc, requiredDocsDone, type DocKey } from '@/lib/renewal'
import { dayLabel } from '@/lib/format'
import styles from '@/styles/documents.module.css'

const ICONS: Record<DocKey, typeof IdCard> = { student_pass: IdCard, passport: BookOpen, insurance: ShieldPlus, ikad: CreditCard }

export function AddDocumentsScreen({ openType, manage = false }: { openType: string | null; manage?: boolean }) {
  const t = useTranslations('documents2')
  const locale = useLocale()
  const router = useRouter()
  const store = useStore()
  const [open, setOpen] = useState<DocKey | null>(null)
  const done = requiredDocsDone(store)
  const ready = done === REQUIRED_DOCS.length
  const name = store.profile?.displayName

  useEffect(() => {
    if (openType && (ALL_DOCS as string[]).includes(openType)) setOpen(openType as DocKey)
  }, [openType])

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <span className={styles.kicker}>{manage ? t('manage.kicker') : t('kicker')}</span>
        <h1 className={styles.title}>{manage ? t('manage.title') : name ? t('titleNamed', { name }) : t('title')}</h1>
        <p className={styles.lead}>{manage ? t('manage.lead') : t('lead')}</p>
      </header>

      <section className={styles.card} aria-labelledby="docs-title">
        <div className={styles.cardHead}>
          <h2 id="docs-title" className={styles.cardTitle}>{t('yourDocuments')}</h2>
          <span className={styles.progressText}>{t('progress', { done, total: REQUIRED_DOCS.length })}</span>
        </div>
        <div className={styles.meter} aria-hidden="true">
          {REQUIRED_DOCS.map((k, i) => <span key={k} className={i < done ? styles.meterOn : undefined} />)}
        </div>

        <ul className={styles.list}>
          {ALL_DOCS.map((key) => {
            const doc = findDoc(store, key)
            const Icon = ICONS[key]
            const required = REQUIRED_DOCS.includes(key)
            return (
              <li key={key} className={styles.item}>
                <div className={styles.itemMain}>
                  <span className={`${styles.icon} ${doc ? styles.iconDone : ''}`} aria-hidden="true">
                    {doc ? <Check size={18} strokeWidth={2.25} /> : <Icon size={18} strokeWidth={1.75} />}
                  </span>
                  <div className={styles.itemText}>
                    <span className={styles.itemName}>
                      {t(`types.${key}.name`)}
                      <span className={styles.req}>{required ? t('required') : t('optional')}</span>
                    </span>
                    <span className={styles.itemSub}>
                      {doc
                        ? key === 'passport' && doc.blankPages != null
                          ? t('savedPassport', { date: dayLabel(doc.expiry, locale, { year: true }), pages: doc.blankPages })
                          : t('saved', { date: dayLabel(doc.expiry, locale, { year: true }) })
                        : t(`types.${key}.sub`)}
                    </span>
                  </div>
                  <div className={styles.itemActions}>
                    {doc ? (
                      <>
                        <StatusChip tone="ok">{t('added')}</StatusChip>
                        <button type="button" className={styles.linkBtn} onClick={() => setOpen(open === key ? null : key)} aria-expanded={open === key}>
                          {t('edit')}
                        </button>
                      </>
                    ) : (
                      <>
                        <Link href={`/documents/scan?type=${key}&from=${manage ? '/documents' : '/welcome/documents'}`} className={styles.scanBtn}>
                          <ScanLine size={16} strokeWidth={2} aria-hidden="true" />
                          {t('scan')}
                        </Link>
                        <button type="button" className={styles.typeBtn} onClick={() => setOpen(open === key ? null : key)} aria-expanded={open === key}>
                          <PencilLine size={16} strokeWidth={2} aria-hidden="true" />
                          {t('type')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {open === key && <TypeDates docKey={key} onDone={() => setOpen(null)} />}
              </li>
            )
          })}
        </ul>

        <p className={styles.privacy}>
          <Lock size={16} strokeWidth={1.75} aria-hidden="true" />
          {t('privacy')}
        </p>
      </section>

      <div className={styles.footer}>
        <button type="button" className={styles.build} disabled={!ready && !manage} onClick={() => router.push(manage ? '/plan' : '/roadmap')}>
          {manage ? t('manage.open') : t('build')}
          <ArrowRight size={18} strokeWidth={2} aria-hidden="true" className={styles.flip} />
        </button>
        <span className={styles.footNote} role="status">
          {ready ? t('readyNote') : t('needNote', { left: REQUIRED_DOCS.length - done })}
        </span>
      </div>
    </div>
  )
}

function TypeDates({ docKey, onDone }: { docKey: DocKey; onDone: () => void }) {
  const t = useTranslations('documents2')
  const store = useStore()
  const doc = findDoc(store, docKey)
  const [expiry, setExpiry] = useState(doc?.expiry ?? '')
  const [pages, setPages] = useState(doc?.blankPages != null ? String(doc.blankPages) : '')
  const [tried, setTried] = useState(false)
  const pagesNum = pages === '' ? null : Number(pages)
  const pagesOk = docKey !== 'passport' || (pagesNum !== null && Number.isInteger(pagesNum) && pagesNum >= 0 && pagesNum <= 80)

  const save = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!isValidDay(expiry) || !pagesOk) return
    upsertObligation({ type: docKey, expiry, blankPages: docKey === 'passport' ? pagesNum : null })
    act(`document_saved_${docKey}`)
    onDone()
  }

  return (
    <form className={styles.inline} onSubmit={save} noValidate>
      <div className={styles.inlineField}>
        <label htmlFor={`${docKey}-expiry`}>{t('expiry')}</label>
        <input id={`${docKey}-expiry`} type="date" className={styles.input} value={expiry} onChange={(e) => setExpiry(e.target.value)}
          aria-invalid={tried && !isValidDay(expiry)} autoFocus />
        {tried && !isValidDay(expiry) && <p className={styles.error}>{t('expiryRequired')}</p>}
      </div>
      {docKey === 'passport' && (
        <div className={styles.inlineField}>
          <label htmlFor="pages">{t('blankPages')}</label>
          <input id="pages" type="number" inputMode="numeric" min={0} max={80} className={styles.input} value={pages}
            onChange={(e) => setPages(e.target.value)} aria-invalid={tried && !pagesOk} aria-describedby="pages-help" />
          <p id="pages-help" className={tried && !pagesOk ? styles.error : styles.help}>{t('blankPagesHelp')}</p>
        </div>
      )}
      <button type="submit" className={styles.save}>{t('save')}</button>
    </form>
  )
}
