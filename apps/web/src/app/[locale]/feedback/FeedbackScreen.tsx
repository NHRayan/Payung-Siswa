// Author: Nahid Hasan Rayan (NHR)
'use client'
// Feedback is named, not anonymous: the team can reply by email. A few quick taps (how useful,
// does it make life easier, would you recommend it, what helps most), then two optional written
// answers. Afterwards Amber says thank you.
import { useState, type FormEvent } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Heart } from 'lucide-react'
import { Link, usePathname } from '@/i18n/navigation'
import { useStore } from '@/lib/useStore'
import { api } from '@/lib/api'
import { act } from '@/lib/usage'
import { composeFeedback, HELPS, type Easier, type Help, type Recommend } from '@/lib/feedback'
import { CatSvg } from '@/components/pets/WalkingCat'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'
import f from '@/styles/feedback.module.css'

const TYPES = [['liked', 'feedback'], ['idea', 'idea'], ['wrong', 'bug']] as const
const EASIER: Easier[] = ['yes', 'little', 'no']
const RECOMMEND: Recommend[] = ['yes', 'maybe', 'no']

export function FeedbackScreen() {
  const t = useTranslations('feedback')
  const locale = useLocale()
  const path = usePathname()
  const { profile } = useStore()
  const [type, setType] = useState<(typeof TYPES)[number][0] | null>(null)
  const [useful, setUseful] = useState<number | null>(null)
  const [easier, setEasier] = useState<Easier | null>(null)
  const [recommend, setRecommend] = useState<Recommend | null>(null)
  const [helps, setHelps] = useState<Help[]>([])
  const [liked, setLiked] = useState('')
  const [improve, setImprove] = useState('')
  const [tried, setTried] = useState(false)
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  // A report of something wrong needs words; ratings alone are enough for everything else.
  const needsWords = type === 'wrong'
  const wordsOk = !needsWords || improve.trim().length >= 10
  const missing = { type: !type, useful: !useful, easier: !easier, recommend: !recommend, words: !wordsOk }
  const valid = !Object.values(missing).some(Boolean)

  const toggleHelp = (h: Help) => setHelps((xs) => (xs.includes(h) ? xs.filter((x) => x !== h) : [...xs, h]))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!valid || state === 'sending') return
    setState('sending')
    const apiType = TYPES.find(([k]) => k === type)![1]
    const sender = profile ? `${profile.displayName} · ${profile.matricNo}` : ''
    try {
      await api.postProblem({
        type: apiType,
        message: composeFeedback({ useful, easier, recommend, helps, sender, liked, improve }),
        page: path, locale, replyRequested: Boolean(profile?.email),
        ...(profile?.email ? { email: profile.email } : {}),
      })
      act('feedback_sent')
      setState('sent')
      window.scrollTo({ top: 0 })
    } catch {
      setState('error')
    }
  }

  if (state === 'sent') {
    const name = profile?.displayName?.split(' ')[0]
    return (
      <div className={ws.page}>
        <section className={`${ws.card} ${f.thanks}`} aria-live="polite">
          <div className={f.catStage} aria-hidden="true">
            <span className={`${f.heart} ${f.h1}`}><Heart size={18} fill="currentColor" /></span>
            <span className={`${f.heart} ${f.h2}`}><Heart size={14} fill="currentColor" /></span>
            <span className={`${f.heart} ${f.h3}`}><Heart size={16} fill="currentColor" /></span>
            <CatSvg width={156} height={117} className={f.cat} />
          </div>
          <h1 className={ws.title}>{name ? t('thanksName', { name }) : t('thanks')}</h1>
          <p className={ws.lead}>{t('thanksLead')}</p>
          <p className={f.amber}>{t('amberSays')}</p>
          <Link href="/home" className={ws.btnPrimary}>{t('home')}</Link>
        </section>
      </div>
    )
  }

  const err = (k: keyof typeof missing) => tried && missing[k]

  return (
    <div className={ws.page}>
      <header className={ws.headText}>
        <h1 className={ws.title}>{t('title')}</h1>
        <p className={ws.lead}>{t('lead')}</p>
      </header>
      <form className={`${ws.card} ${f.form}`} onSubmit={submit} noValidate>
        <fieldset className={s.field} aria-invalid={err('type') || undefined}>
          <legend className={s.label}>{t('typeLabel')}</legend>
          <div className={s.chips}>
            {TYPES.map(([k]) => <button key={k} type="button" className={s.chip} aria-pressed={type === k} onClick={() => setType(k)}>{t(`types.${k}`)}</button>)}
          </div>
          {err('type') && <p className={s.error}>{t('pickOne')}</p>}
        </fieldset>

        <fieldset className={s.field}>
          <legend className={s.label}>{t('usefulLabel')}</legend>
          <div className={s.ease}>
            {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={useful === n} aria-label={t('usefulN', { n })} onClick={() => setUseful(n)}>{n}</button>)}
          </div>
          <div className={s.easeLabels} aria-hidden="true"><span>{t('notUseful')}</span><span>{t('veryUseful')}</span></div>
          {err('useful') && <p className={s.error}>{t('pickOne')}</p>}
        </fieldset>

        <fieldset className={s.field}>
          <legend className={s.label}>{t('easierLabel')}</legend>
          <div className={f.segment}>
            {EASIER.map((k) => <button key={k} type="button" aria-pressed={easier === k} onClick={() => setEasier(k)}>{t(`easier.${k}`)}</button>)}
          </div>
          {err('easier') && <p className={s.error}>{t('pickOne')}</p>}
        </fieldset>

        <fieldset className={s.field}>
          <legend className={s.label}>{t('recommendLabel')}</legend>
          <div className={f.segment}>
            {RECOMMEND.map((k) => <button key={k} type="button" aria-pressed={recommend === k} onClick={() => setRecommend(k)}>{t(`recommend.${k}`)}</button>)}
          </div>
          {err('recommend') && <p className={s.error}>{t('pickOne')}</p>}
        </fieldset>

        <fieldset className={s.field}>
          <legend className={s.label}>{t('helpsLabel')} <span className={f.optional}>{t('optional')}</span></legend>
          <div className={s.chips}>
            {HELPS.map((h) => <button key={h} type="button" className={s.chip} aria-pressed={helps.includes(h)} onClick={() => toggleHelp(h)}>{t(`helps.${h}`)}</button>)}
          </div>
        </fieldset>

        <div className={s.field}>
          <label htmlFor="fb-liked" className={s.label}>{t('likedLabel')} <span className={f.optional}>{t('optional')}</span></label>
          <textarea id="fb-liked" className={s.textarea} maxLength={600} value={liked} onChange={(e) => setLiked(e.target.value)} placeholder={t('likedPlaceholder')} />
          <span className={s.count}>{liked.length}/600</span>
        </div>

        <div className={s.field}>
          <label htmlFor="fb-improve" className={s.label}>{needsWords ? t('wrongLabel') : t('improveLabel')} {!needsWords && <span className={f.optional}>{t('optional')}</span>}</label>
          <textarea id="fb-improve" className={s.textarea} maxLength={600} value={improve} onChange={(e) => setImprove(e.target.value)}
            placeholder={needsWords ? t('wrongPlaceholder') : t('improvePlaceholder')} aria-invalid={err('words') || undefined} />
          <span className={s.count}>{improve.length}/600</span>
          {err('words') && <p className={s.error}>{t('wrongNeedsWords')}</p>}
        </div>

        <p className={ws.cardSub}>{profile ? t('sentAs', { name: profile.displayName, matric: profile.matricNo }) : t('sentAsAccount')}</p>
        {tried && !valid && <p className={s.error} role="alert">{t('fixAbove')}</p>}
        {state === 'error' && <p className={s.error} role="alert">{t('error')}</p>}
        <button type="submit" className={ws.btnPrimary} disabled={state === 'sending'} aria-busy={state === 'sending'}>{t('send')}</button>
      </form>
    </div>
  )
}
