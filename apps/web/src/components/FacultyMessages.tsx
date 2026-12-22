// Author: Nahid Hasan Rayan (NHR)
'use client'
// Faculty-aware wording. Messages are written for MJIIT; students of another faculty get that
// faculty's overlay (messages.facultyOverlay.<FACULTY>) merged over them, so every screen that
// mentions the academic office, letters or the faculty name follows the student's own faculty
// without each screen knowing about faculties. Overlays are in English until translated.
import { useMemo, type ReactNode } from 'react'
import { NextIntlClientProvider, useLocale, useMessages } from 'next-intl'
import { useStore } from '@/lib/useStore'
import { facultyOf } from '@/lib/faculty'
import { isTree, overlay, type Tree } from '@/lib/messageOverlay'

export function FacultyMessages({ children }: { children: ReactNode }) {
  const messages = useMessages() as Tree
  const locale = useLocale()
  const { profile } = useStore()
  const faculty = facultyOf(profile?.programme)
  const over = (messages.facultyOverlay as Tree | undefined)?.[faculty]
  const merged = useMemo(() => (isTree(over) ? overlay(messages, over) : null), [messages, over])
  if (!merged) return <>{children}</>
  return <NextIntlClientProvider locale={locale} messages={merged as never}>{children}</NextIntlClientProvider>
}
