// Author: Nahid Hasan Rayan (NHR)
'use client'
// Scan a document on the phone: take a photo, read it on the device, confirm the date, save.
// The photo lives only in memory as an object URL and is released as soon as it is read.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { Camera, Lock, RotateCcw, X, CircleCheck } from 'lucide-react'
import { isValidDay } from '@payung/engine'
import { Link, useRouter } from '@/i18n/navigation'
import { StatusChip } from '@/components/canopy/Canopy'
import { pickExpiry } from '@/lib/ocrDates'
import { upsertObligation, readStore } from '@/lib/repo'
import { useToday } from '@/lib/useToday'
import type { DocKey } from '@/lib/renewal'
import styles from '@/styles/scan.module.css'

const TYPES: DocKey[] = ['student_pass', 'passport', 'insurance', 'ikad']

type Phase = 'capture' | 'reading' | 'review' | 'failed'

export function ScanScreen({ type: rawType, returnTo }: { type: string; returnTo: string }) {
  const t = useTranslations('scan')
  const td = useTranslations('documents2')
  const router = useRouter()
  const today = useToday()
  const type: DocKey = (TYPES as string[]).includes(rawType) ? (rawType as DocKey) : 'student_pass'
  const fileRef = useRef<HTMLInputElement>(null)
  const [phase, setPhase] = useState<Phase>('capture')
  const [preview, setPreview] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [expiry, setExpiry] = useState('')
  const [suggested, setSuggested] = useState(false)
  const [pages, setPages] = useState('')
  const [tried, setTried] = useState(false)

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  useEffect(() => {
    const existing = readStore().obligations.find((o) => o.type === type)
    if (existing?.blankPages != null) setPages(String(existing.blankPages))
  }, [type])

  async function onFile(file: File | undefined) {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    setPhase('reading')
    setProgress(0)
    try {
      const text = await readDocumentTextLazy(file, setProgress)
      const found = pickExpiry(text, today)
      setExpiry(found ?? '')
      setSuggested(Boolean(found))
      setPhase(found ? 'review' : 'failed')
    } catch {
      setPhase('failed')
    } finally {
      // The photo is gone the moment reading ends, whatever the result.
      URL.revokeObjectURL(url)
      setPreview(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const pagesNum = pages === '' ? null : Number(pages)
  const pagesOk = type !== 'passport' || (pagesNum !== null && Number.isInteger(pagesNum) && pagesNum >= 0 && pagesNum <= 80)
  const valid = isValidDay(expiry) && pagesOk

  function save(e: FormEvent) {
    e.preventDefault()
    setTried(true)
    if (!valid) return
    upsertObligation({ type, expiry, blankPages: type === 'passport' ? pagesNum : null })
    router.push(returnTo)
  }

  const docName = td(`types.${type}.name`)

  return (
    <div className={styles.screen}>
      <header className={styles.top}>
        <Link href={returnTo} className={styles.cancel}>
          <X size={18} strokeWidth={2} aria-hidden="true" />
          {t('cancel')}
        </Link>
        <h1 className={styles.heading}>{t('title', { doc: docName })}</h1>
        <span className={styles.topSpacer} aria-hidden="true" />
      </header>

      {(phase === 'capture' || phase === 'reading') && (
        <section className={styles.capture} aria-live="polite">
          <div className={styles.frame}>
            {preview ? (
              <img src={preview} alt="" className={styles.preview} />
            ) : (
              <span className={styles.frameHint}>{t(`frame.${type}`)}</span>
            )}
            <span className={`${styles.corner} ${styles.tl}`} aria-hidden="true" />
            <span className={`${styles.corner} ${styles.tr}`} aria-hidden="true" />
            <span className={`${styles.corner} ${styles.bl}`} aria-hidden="true" />
            <span className={`${styles.corner} ${styles.br}`} aria-hidden="true" />
            {phase === 'reading' && <span className={styles.scanLine} aria-hidden="true" />}
          </div>
          <p className={styles.tip}>{t('tip')}</p>
          {phase === 'reading' ? (
            <div className={styles.reading} role="status">
              <progress max={1} value={progress} className={styles.progress} aria-label={t('reading')} />
              <span>{t('reading')}</span>
            </div>
          ) : (
            <>
              <input
                ref={fileRef}
                id="photo"
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
              <label htmlFor="photo" className={styles.shutter}>
                <Camera size={20} strokeWidth={2} aria-hidden="true" />
                {t('take')}
              </label>
              <Link href={`${returnTo}${returnTo.includes('?') ? '&' : '?'}type=${type}`} className={styles.typeInstead}>{t('typeInstead')}</Link>
            </>
          )}
        </section>
      )}

      {(phase === 'review' || phase === 'failed') && (
        <form className={styles.review} onSubmit={save} noValidate>
          <h2 className={styles.reviewTitle}>{phase === 'review' ? t('review.title') : t('failed.title')}</h2>
          <p className={styles.reviewLead}>{phase === 'review' ? t('review.lead') : t('failed.lead')}</p>

          <dl className={styles.summary}>
            <div>
              <dt>{t('review.document')}</dt>
              <dd>{docName}</dd>
            </div>
          </dl>

          <div className={styles.field}>
            <div className={styles.fieldHead}>
              <label htmlFor="expiry">{t('review.expiry')}</label>
              {suggested && <StatusChip tone="soon">{t('review.check')}</StatusChip>}
            </div>
            <input id="expiry" type="date" className={styles.input} value={expiry} onChange={(e) => { setExpiry(e.target.value); setSuggested(false) }}
              aria-invalid={tried && !isValidDay(expiry)} />
            {tried && !isValidDay(expiry) && <p className={styles.error}>{t('review.expiryRequired')}</p>}
          </div>

          {type === 'passport' && (
            <div className={styles.field}>
              <label htmlFor="pages">{td('blankPages')}</label>
              <input id="pages" type="number" inputMode="numeric" min={0} max={80} className={styles.input} value={pages}
                onChange={(e) => setPages(e.target.value)} aria-describedby="pages-help" aria-invalid={tried && !pagesOk} />
              <p id="pages-help" className={tried && !pagesOk ? styles.error : styles.help}>{td('blankPagesHelp')}</p>
            </div>
          )}

          <p className={styles.deleted}>
            {phase === 'review' ? <CircleCheck size={16} strokeWidth={1.75} aria-hidden="true" /> : <Lock size={16} strokeWidth={1.75} aria-hidden="true" />}
            {t('deleted')}
          </p>

          <div className={styles.actions}>
            <button type="button" className={styles.ghost} onClick={() => { setPhase('capture'); setTried(false) }}>
              <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
              {t('retake')}
            </button>
            <button type="submit" className={styles.primary}>{t('save')}</button>
          </div>
        </form>
      )}
    </div>
  )
}

async function readDocumentTextLazy(file: File, onProgress: (p: number) => void): Promise<string> {
  const { readDocumentText } = await import('@/lib/scan')
  return readDocumentText(file, onProgress)
}
