// Author: Nahid Hasan Rayan (NHR)
'use client'
// useRuleSet: /rules/current with ETag + localStorage cache + build-time fallback so Check
// works on first load, offline, or when the API is down.
import { useQuery } from '@tanstack/react-query'
import { RuleSetSchema, type RuleSet } from '@payung/contract'
import { api } from './api'

const CACHE_KEY = 'payung-ruleset'
const FALLBACK: RuleSet = require('./ruleset.fallback.json')

export function useRuleSet() {
  return useQuery({
    queryKey: ['ruleset'],
    queryFn: async () => {
      try {
        const etag = typeof window !== 'undefined' ? window.localStorage.getItem(CACHE_KEY + '-etag') : null
        const data = await api.rules(etag ?? undefined)
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(CACHE_KEY, JSON.stringify(data))
          } catch { /* quota — the fallback still works */ }
        }
        return RuleSetSchema.parse(data)
      } catch (e) {
        const cached = typeof window !== 'undefined' ? window.localStorage.getItem(CACHE_KEY) : null
        if (cached) {
          try {
            return RuleSetSchema.parse(JSON.parse(cached))
          } catch { /* fall through to build-time seed */ }
        }
        throw e
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: 1,
  })
}

export function fallbackRuleSet(): RuleSet {
  return FALLBACK
}
