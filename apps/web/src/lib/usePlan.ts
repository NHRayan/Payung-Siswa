// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useMemo } from 'react'
import { diffDays, addDays, type RenewalDates, type RenewalCountdown } from '@payung/engine'
import { useStore } from './useStore'
import { useToday } from './useToday'
import { buildPlan } from './renewal'

/** The plan for the device's documents, recomputed when the store or the KL day changes. */
export function usePlan() {
  const store = useStore()
  const today = useToday()
  const plan = useMemo(() => (today === '1970-01-01' ? null : buildPlan(store, today)), [store, today])
  return { store, today, plan, hydrated: today !== '1970-01-01' }
}

/**
 * Gauge geometry: the arc runs from two weeks before the safe start to the expiry, so the
 * Sun tick (submit by) and Ember tick (last day) sit in the middle and today moves along it.
 */
export function gaugeFor(d: RenewalDates, today: string) {
  const from = addDays(d.start, -14)
  const span = diffDays(d.expiry, from)
  const at = (day: string) => Math.min(1, Math.max(0, diffDays(day, from) / span))
  return { progress: at(today), startAt: at(d.start), sunAt: at(d.target), emberAt: at(d.lastDay) }
}

export type CountdownKey = 'toStart' | 'toSubmit' | 'toLastDay' | 'toExpiry' | 'expired'

export function countdownKey(c: RenewalCountdown): CountdownKey {
  return c.phase === 'before_start' ? 'toStart'
    : c.phase === 'started' ? 'toSubmit'
    : c.phase === 'past_target' ? 'toLastDay'
    : c.phase === 'past_last_day' ? 'toExpiry'
    : 'expired'
}
