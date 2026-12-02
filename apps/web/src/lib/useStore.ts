// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useSyncExternalStore } from 'react'
import { readStore, subscribeStore, type Store } from './repo'

export function useStore(): Store {
  return useSyncExternalStore(subscribeStore, readStore, () => readStoreFallback())
}

function readStoreFallback(): Store {
  return {
    version: 2,
    obligations: [],
    consent: { analytics: false, assistantContext: false, privacyVersion: '' },
    kitProgress: {},
    firstResultAt: null,
    offlineSeen: false,
  }
}
