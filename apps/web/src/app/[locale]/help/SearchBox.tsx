// Author: Nahid Hasan Rayan (NHR)
'use client'
// Client-side search over the per-locale search-index. Results grouped by type.
// Search terms logged via telemetry only when short and non-sensitive.
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Search as SearchIcon } from 'lucide-react'
import type { SearchItem } from '@payung/contract'
import { api } from '@/lib/api'
import { Link } from '@/i18n/navigation'
import { track } from '@/lib/telemetry'

const GROUPS = ['guide_step', 'kit', 'office', 'rule', 'faq', 'task'] as const

export function SearchBox() {
  const t = useTranslations('help')
  const locale = useLocale()
  const [q, setQ] = useState('')

  const index = useQuery({
    queryKey: ['search-index', locale],
    queryFn: () => api.searchIndex(locale),
    staleTime: Infinity,
  })

  const results = useMemo(() => {
    const needle = q.toLowerCase().trim()
    if (!needle || needle.length < 2 || !index.data) return []
    const terms = needle.split(/\s+/)
    return index.data.items
      .map((item) => {
        const hay = `${item.title} ${item.text} ${item.synonyms.join(' ')}`.toLowerCase()
        const hits = terms.filter((term) => hay.includes(term)).length
        return { item, hits }
      })
      .filter((r) => r.hits === terms.length)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 12)
      .map((r) => r.item)
  }, [q, index.data])

  const grouped = useMemo(() => {
    const map = new Map<string, SearchItem[]>()
    for (const g of GROUPS) map.set(g, [])
    for (const r of results) map.get(r.type)?.push(r)
    return [...map.entries()].filter(([, items]) => items.length > 0)
  }, [results])

  const onSearch = (value: string) => {
    setQ(value)
    if (value.trim().length >= 2 && value.trim().length <= 60) {
      track('search', {}, { q: value.trim(), hits: results.length })
    }
  }

  return (
    <div>
      <div className="search-input">
        <SearchIcon size={20} strokeWidth={1.5} aria-hidden="true" />
        <input
          type="search"
          className="field"
          placeholder={t('searchPlaceholder')}
          value={q}
          onChange={(e) => onSearch(e.target.value)}
          aria-label={t('searchPlaceholder')}
        />
      </div>

      {q.trim().length >= 2 && results.length === 0 && (
        <p className="t-small txt-secondary" style={{ marginTop: 8 }}>{t('searchNoResults')}</p>
      )}

      {grouped.map(([group, items]) => (
        <div key={group} style={{ marginTop: 12 }}>
          <p className="t-kicker">{t(`searchGroups.${group}`)}</p>
          {items.map((item) => (
            <Link
              key={`${item.type}-${item.id}`}
              href={item.target as '/rules'}
              className="card"
              style={{ display: 'block', padding: '10px 16px', marginTop: 8, textDecoration: 'none', color: 'inherit' }}
            >
              <span className="t-small" style={{ display: 'block', fontWeight: 500 }}>{highlight(item.title, q)}</span>
              <span className="t-caption txt-muted">{highlight(truncate(item.text), q)}</span>
            </Link>
          ))}
        </div>
      ))}
    </div>
  )
}

function truncate(text: string): string {
  return text.length > 80 ? `${text.slice(0, 80)}…` : text
}

function highlight(text: string, q: string) {
  const needle = q.trim()
  if (!needle || needle.length < 2) return text
  const i = text.toLowerCase().indexOf(needle.toLowerCase())
  if (i < 0) return text
  return (
    <>
      {text.slice(0, i)}
      <mark className="search-hit">{text.slice(i, i + needle.length)}</mark>
      {text.slice(i + needle.length)}
    </>
  )
}
