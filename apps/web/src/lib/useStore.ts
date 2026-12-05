// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useSyncExternalStore } from 'react'
import { readStore, subscribeStore, type Store } from './repo'

// React requires getServerSnapshot to return the same object between calls.
const SERVER_SNAPSHOT: Store = {
  version: 2,
  obligations: [],
  consent: { analytics: false, assistantContext: false, privacyVersion: '' },
  kitProgress: {},
  firstResultAt: null,
  offlineSeen: false,
  profile: null,
  renewalDone: [],
  readyDone: [],
  remindersOff: [],
  customReminders: [],
  snoozedOn: null,
  catOn: true,
}

export function useStore(): Store {
  return useSyncExternalStore(subscribeStore, readStore, readStoreFallback)
}

function readStoreFallback(): Store {
  return SERVER_SNAPSHOT
}