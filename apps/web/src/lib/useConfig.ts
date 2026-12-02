// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useQuery } from '@tanstack/react-query'
import type { Config } from '@payung/contract'
import { api } from './api'

/** /config, 60s revalidate, drives flags, locale list, versions. */
export function useConfig() {
  return useQuery<Config, Error>({
    queryKey: ['config'],
    queryFn: () => api.config(),
    staleTime: 60 * 1000,
    retry: 1,
  })
}
