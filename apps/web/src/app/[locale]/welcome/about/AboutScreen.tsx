// Author: Nahid Hasan Rayan (NHR)
'use client'
// Onboarding steps 3 and 4: about you, then privacy choices and terms.
// A draft is kept in session storage so a refresh or a language switch keeps progress.
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowRight, Lock } from 'lucide-react'
import { CONSENT_SCHEMA_VERSION } from '@payung/contract'
import { Link, useRouter, usePathname } from '@/i18n/navigation'
import { LegalSheet } from '@/components/legal/LegalSheet'
import { OnboardingFrame } from '@/components/onboarding/OnboardingFrame'
import { FACULTIES, FACULTY_PROGRAMMES, facultyOf, pushFaculty, type Faculty } from '@/lib/faculty'
import { PROGRAMME_CODES, STUDY_STAGES, PRIVACY_VERSION, readStore, setProfile, setConsent, type Profile } from '@/lib/repo'
import styles from '@/styles/onboarding.module.css'

const DRAFT_KEY = 'payung-onboarding-draft'
const MATRIC = /^[A-Z0-9]{6,12}$/
const LANGS: [string, string][] = [['en', 'English'], ['ms', 'Melayu'], ['zh-Hans', '中文'], ['ar', 'العربية']]

type Draft = {
  step: 'about' | 'privacy'
  displayName: string
  matricNo: string
  faculty: Faculty | ''
  programme: string
  stage: string
  emailReminders: boolean
  saveToAccount: boolean
  askAi: boolean
  terms: boolean
}

const EMPTY: Draft = {
  step: 'about', displayName: '', matricNo: '', faculty: '', programme: '', stage: '',
  emailReminders: true, saveToAccount: true, askAi: true, terms: false,
}

function loadDraft(): Draft {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY)
    if (raw) return { ...EMPTY, ...(JSON.parse(raw) as Partial<Draft>) }
  } catch { /* unavailable */ }
  const p = readStore().profile
  return p
    ? { ...EMPTY, displayName: p.displayName, matricNo: p.matricNo, faculty: facultyOf(p.programme), programme: p.programme, stage: p.stage, ...p.prefs, terms: Boolean(p.termsAcceptedAt) }
    : EMPTY
}

export function AboutScreen({ locale }: { locale: string }) {
  const t = useTranslations('onboard')
  const router = useRouter()
  const pathname = usePathname()
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [legal, setLegal] = useState<'terms' | 'privacy' | null>(null)
  const [ready, setReady] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setDraft(loadDraft())
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)) } catch { /* unavailable */ }
  }, [draft, ready])

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const errors = {
    displayName: !draft.displayName.trim(),
    matricNo: !MATRIC.test(draft.matricNo),
    faculty: !draft.faculty,
    programme: !PROGRAMME_CODES.includes(draft.programme as Profile['programme']) || (draft.faculty !== '' && facultyOf(draft.programme) !== draft.faculty),
    stage: !STUDY_STAGES.includes(draft.stage as Profile['stage']),
  }
  const aboutValid = !Object.values(errors).some(Boolean)

  const continueAbout = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!aboutValid) {
      const first = (Object.keys(errors) as (keyof typeof errors)[]).find((k) => errors[k])
      document.getElementById(first === 'stage' ? 'stage-new' : first ?? '')?.focus()
      return
    }
    setTried(false)
    set('step', 'privacy')
    window.scrollTo({ top: 0 })
  }

  const finish = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!draft.terms || !aboutValid || busy) return
    setBusy(true)
    let email: string | null = null
    try { email = sessionStorage.getItem('payung-pending-email') } catch { /* unavailable */ }
    const now = new Date().toISOString()
    setProfile({
      displayName: draft.displayName.trim(),
      matricNo: draft.matricNo,
      programme: draft.programme as Profile['programme'],
      stage: draft.stage as Profile['stage'],
      email,
      termsAcceptedAt: now,
      prefs: { emailReminders: draft.emailReminders, saveToAccount: draft.saveToAccount, askAi: draft.askAi },
    })
    setConsent({ analytics: true, assistantContext: draft.askAi, privacyVersion: PRIVACY_VERSION })
    void pushFaculty(draft.programme)
    // Best effort: the account keeps the consent record when signed in. Offline or mock still continues.
    try {
      await fetch('/api/v1/consents', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          schemaVersion: CONSENT_SCHEMA_VERSION,
          privacyVersion: PRIVACY_VERSION,
          scopes: [
            { scope: 'email_reminders', granted: draft.emailReminders },
            { scope: 'assistant', granted: draft.askAi },
            { scope: 'telemetry', granted: true },
          ],
        }),
      })
    } catch { /* continue */ }
    try { sessionStorage.removeItem(DRAFT_KEY) } catch { /* unavailable */ }
    router.push('/welcome/documents')
  }

  if (draft.step === 'privacy') {
    const toggles = [
      ['emailReminders', 'privacy.reminders'],
      ['saveToAccount', 'privacy.save'],
      ['askAi', 'privacy.ai'],
    ] as const
    return (
      <OnboardingFrame step="privacy" locale={locale}>
        <LegalSheet kind={legal} onClose={() => setLegal(null)} />
        <h1 className={styles.title}>{t('privacy.title')}</h1>
        <p className={styles.lead}>{t('privacy.lead')}</p>
        <form className={styles.form} onSubmit={finish} noValidate>
          <ul className={styles.toggles}>
            {toggles.map(([key, label]) => (
              <li key={key} className={styles.toggleRow}>
                <span className={styles.toggleText}>
                  <span id={`${key}-label`} className={styles.toggleTitle}>{t(`${label}.title`)}</span>
                  <span id={`${key}-desc`} className={styles.toggleDesc}>{t(`${label}.desc`)}</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft[key]}
                  aria-labelledby={`${key}-label`}
                  aria-describedby={`${key}-desc`}
                  className={styles.switch_}
                  onClick={() => set(key, !draft[key])}
                >
                  <span className={styles.switchKnob} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.note}>
            <Lock size={16} strokeWidth={1.75} aria-hidden="true" />
            {t('privacy.local')}
          </p>
          <label className={`${styles.check} ${tried && !draft.terms ? styles.checkError : ''}`}>
            <input type="checkbox" checked={draft.terms} onChange={(e) => set('terms', e.target.checked)} aria-invalid={tried && !draft.terms} aria-describedby="terms-error" />
            <span>
              {t('privacy.agree')} <button type="button" className={styles.linkBtn} onClick={(e) => { e.preventDefault(); setLegal('terms') }}>{t('privacy.terms')}</button>. {t('privacy.usage')}
            </span>
          </label>
          {tried && !draft.terms && <p id="terms-error" className={styles.error} role="alert">{t('privacy.termsRequired')}</p>}
          <div className={styles.row}>
            <button type="button" className={styles.ghost} onClick={() => set('step', 'about')}>{t('back')}</button>
            <button type="submit" className={styles.primary} disabled={busy} aria-busy={busy}>
              {t('privacy.submit')}
              <ArrowRight size={18} strokeWidth={2} aria-hidden="true" className={styles.flip} />
            </button>
          </div>
        </form>
      </OnboardingFrame>
    )
  }

  return (
    <OnboardingFrame step="about" locale={locale}>
      <h1 className={styles.title}>{t('about.title')}</h1>
      <p className={styles.lead}>{t('about.lead')}</p>
      <form className={styles.form} onSubmit={continueAbout} noValidate>
        <div className={styles.field}>
          <label htmlFor="displayName" className={styles.label}>{t('about.name')}</label>
          <input id="displayName" className={styles.input} autoComplete="given-name" maxLength={60} value={draft.displayName}
            onChange={(e) => set('displayName', e.target.value)} aria-invalid={tried && errors.displayName} aria-describedby="displayName-err" />
          {tried && errors.displayName && <p id="displayName-err" className={styles.error}>{t('about.nameRequired')}</p>}
        </div>

        <fieldset className={styles.field}>
          <legend className={styles.label}>{t('about.language')}</legend>
          <div className={styles.segmented}>
            {LANGS.map(([code, name]) => (
              <button
                key={code}
                type="button"
                lang={code}
                aria-pressed={code === locale}
                className={styles.segment}
                onClick={() => { if (code !== locale) router.replace(pathname, { locale: code }) }}
              >
                {name}
              </button>
            ))}
          </div>
        </fieldset>

        <div className={styles.field}>
          <label htmlFor="matricNo" className={styles.label}>{t('about.matric')}</label>
          <input id="matricNo" className={`${styles.input} ${styles.mono}`} autoComplete="off" autoCapitalize="characters" spellCheck={false}
            maxLength={12} dir="ltr" placeholder="A24MJ0000" value={draft.matricNo}
            onChange={(e) => set('matricNo', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            aria-invalid={tried && errors.matricNo} aria-describedby="matric-help" />
          <p id="matric-help" className={tried && errors.matricNo ? styles.error : styles.help}>
            {tried && errors.matricNo ? t('about.matricInvalid') : t('about.matricHelp')}
          </p>
        </div>

        <fieldset className={styles.field}>
          <legend className={styles.label}>{t('about.faculty')}</legend>
          <div className={styles.radioCards}>
            {FACULTIES.map((f) => (
              <label key={f} className={styles.radioCard}>
                <input id={`faculty-${f}`} type="radio" name="faculty" value={f} checked={draft.faculty === f}
                  onChange={() => setDraft((d) => ({ ...d, faculty: f, programme: facultyOf(d.programme) === f ? d.programme : '' }))} />
                <span>{t(`about.faculties.${f}`)}</span>
              </label>
            ))}
          </div>
          {tried && errors.faculty && <p className={styles.error}>{t('about.facultyRequired')}</p>}
        </fieldset>

        <div className={styles.field}>
          <label htmlFor="programme" className={styles.label}>{t('about.programme')}</label>
          <select id="programme" className={styles.input} value={draft.programme} onChange={(e) => set('programme', e.target.value)}
            aria-invalid={tried && errors.programme} disabled={!draft.faculty}>
            <option value="" disabled>{draft.faculty ? t('about.programmePick') : t('about.facultyFirst')}</option>
            {(draft.faculty ? FACULTY_PROGRAMMES[draft.faculty] : PROGRAMME_CODES).map((code) => (
              <option key={code} value={code}>{code} · {t(`programmes.${code}`)}</option>
            ))}
          </select>
          {tried && errors.programme && <p className={styles.error}>{t('about.programmeRequired')}</p>}
        </div>

        <fieldset className={styles.field}>
          <legend className={styles.label}>{t('about.stage')}</legend>
          <div className={styles.radioCards}>
            {STUDY_STAGES.map((s) => (
              <label key={s} className={styles.radioCard}>
                <input id={`stage-${s}`} type="radio" name="stage" value={s} checked={draft.stage === s} onChange={() => set('stage', s)} />
                <span>{t(`about.stages.${s}`)}</span>
              </label>
            ))}
          </div>
          <p className={tried && errors.stage ? styles.error : styles.help}>{tried && errors.stage ? t('about.stageRequired') : t('about.stageHelp')}</p>
        </fieldset>

        <button type="submit" className={styles.primary}>
          {t('continue')}
          <ArrowRight size={18} strokeWidth={2} aria-hidden="true" className={styles.flip} />
        </button>
      </form>
    </OnboardingFrame>
  )
}
