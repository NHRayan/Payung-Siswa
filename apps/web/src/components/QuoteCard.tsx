// Author: Nahid Hasan Rayan (NHR)
'use client'
// A few words to keep going, on the Home dashboard. A new quote every time Home opens (never the
// one shown last), and "Another" for the next one. Order is shuffled once per visit.
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Quote as QuoteIcon, RefreshCw } from 'lucide-react'
import { shuffledQuotes, type Quote } from '@/lib/quotes'
import { act } from '@/lib/usage'
import s from '@/styles/quote.module.css'

const LAST_KEY = 'payung-last-quote'

export function QuoteCard() {
  const t = useTranslations('home2.quote')
  const [list, setList] = useState<Quote[] | null>(null)
  const [i, setI] = useState(0)

  useEffect(() => {
    let last: string | null = null
    try { last = window.localStorage.getItem(LAST_KEY) } catch { /* private mode */ }
    const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0
    setList(shuffledQuotes(seed, last))
  }, [])

  const q = list?.[i % list.length]
  useEffect(() => {
    if (!q) return
    try { window.localStorage.setItem(LAST_KEY, q.text) } catch { /* private mode */ }
  }, [q])

  return (
    <section className={s.card} aria-labelledby="quote-h">
      <h2 id="quote-h" className="sr-only">{t('title')}</h2>
      <QuoteIcon className={s.mark} size={28} strokeWidth={1.5} aria-hidden="true" />
      {q ? (
        <figure className={s.fig} key={q.text}>
          <blockquote className={s.text}>{q.text}</blockquote>
          <figcaption className={s.by}>{q.by}{q.note && <span>, {q.note}</span>}</figcaption>
        </figure>
      ) : <div className={s.placeholder} aria-hidden="true" />}
      <button type="button" className={s.next} onClick={() => { setI((n) => n + 1); act('quote_another') }} aria-label={t('another')}>
        <RefreshCw size={15} aria-hidden="true" /><span>{t('another')}</span>
      </button>
    </section>
  )
}
