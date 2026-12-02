// Author: Nahid Hasan Rayan (NHR)
import { defineRouting } from 'next-intl/routing'
import { LOCALES } from '@payung/contract'

export const routing = defineRouting({
  locales: [...LOCALES],
  defaultLocale: 'en',
  localePrefix: 'always',
})
