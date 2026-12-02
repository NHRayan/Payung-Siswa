// Author: Nahid Hasan Rayan (NHR)
'use client'
// The band ladder: 5-row mini-table, days/fine/total in tabular figures, current row on brand-tint.
import { useTranslations } from 'next-intl'
import type { FineWindow } from '@payung/contract'

export function BandLadder({ windows, daysBeforeExpiry }: { windows: FineWindow[]; daysBeforeExpiry: number }) {
  const t = useTranslations('result.bandLadder')
  const sorted = [...windows].sort((a, b) => b.minDays - a.minDays)

  const inWindow = (w: FineWindow) =>
    daysBeforeExpiry >= w.minDays && (w.maxDays === null || daysBeforeExpiry <= w.maxDays)

  return (
    <div style={{ margin: '0 0 12px', borderRadius: 6, border: '1px solid var(--otl-subtle)', overflow: 'hidden' }}>
      <table className="ladder">
        <thead>
          <tr>
            <th className="t-caption" scope="col">{t('days')}</th>
            <th className="t-caption" scope="col">{t('fine')}</th>
            <th className="t-caption" scope="col">{t('total')}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((w) => {
            const current = inWindow(w)
            return (
              <tr key={w.id} className={current ? 'ladder-current' : undefined}>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {w.maxDays === null ? `${w.minDays}+` : `${w.minDays}–${w.maxDays}`}
                  {current && <span className="t-caption" style={{ display: 'block', color: 'var(--brand)' }}>{t('current')}</span>}
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>{w.fineMyr === 0 ? t('noFine') : `RM${w.fineMyr}`}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {w.compoundMinMyr === null
                    ? (w.fineMyr === 0 ? t('noFine') : `RM${w.fineMyr}`)
                    : `RM${(w.fineMyr + w.compoundMinMyr).toLocaleString('en-MY')}–${(w.fineMyr + (w.compoundMaxMyr ?? 0)).toLocaleString('en-MY')}`}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
