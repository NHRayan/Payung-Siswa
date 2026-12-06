// Author: Nahid Hasan Rayan (NHR)
// Night Field: the brand's dark ground. A soft canopy glow from the top corner, five skewed rain streaks
// and a faint dot grid. Pure CSS, no images, no network. Children render above it.
import type { ReactNode } from 'react'
import s from '@/styles/night-field.module.css'

export function NightField({ children, className = '', innerClassName = '', as: Tag = 'div', id, labelledBy, sky }: {
  children?: ReactNode; className?: string; innerClassName?: string; as?: 'div' | 'section' | 'header'; id?: string; labelledBy?: string
  /** The weather tint (landing only). */
  sky?: string
}) {
  return (
    <Tag className={`${s.field} ${className}`} id={id} aria-labelledby={labelledBy} data-sky={sky}>
      <div className={s.layers} aria-hidden="true">
        <div className={s.glow}>
          {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`${s.streak} ${s[`s${n}` as 's1']}`} />)}
        </div>
        <div className={s.beam} />
        <div className={s.dots} />
      </div>
      <div className={`${s.content} ${innerClassName}`}>{children}</div>
    </Tag>
  )
}

/** Only the background layers, for dark surfaces that already own their layout (hero cards, side panels, top bars). */
export function NightLayers() {
  return (
    <div className={s.layers} aria-hidden="true">
      <div className={s.glow}>
        {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`${s.streak} ${s[`s${n}` as 's1']}`} />)}
      </div>
      <div className={s.beam} />
      <div className={s.dots} />
    </div>
  )
}
