// Author: Nahid Hasan Rayan (NHR)
'use client'
// The live KL weather behind the landing sky, and a button to preview every sky.
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { CloudLightning, CloudRain, CloudDrizzle, Wind, Sun, Flame, Cloud, MoonStar, Shuffle } from 'lucide-react'
import { SCENE_EVENT } from '@/components/ui/ascii-monsoon'
import { SCENES, hourLabel, type Scene, type Sky } from '@/lib/weather-scene'
import s from '@/styles/landing.module.css'

const ICON: Record<Scene, typeof Sun> = { thunder: CloudLightning, rain: CloudRain, drizzle: CloudDrizzle, wind: Wind, hot: Flame, sun: Sun, cloud: Cloud, night: MoonStar }

export function WeatherChip({ sky }: { sky: Sky }) {
  const t = useTranslations('home4.weather')
  const [shown, setShown] = useState<Scene>(sky.scene)
  const preview = shown !== sky.scene

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(SCENE_EVENT, { detail: shown }))
    document.getElementById('sky')?.setAttribute('data-sky', shown)
  }, [shown])

  const next = () => setShown((cur) => SCENES[(SCENES.indexOf(cur) + 1) % SCENES.length]!)
  const Icon = ICON[shown]
  const live = sky.source === 'open-meteo'
  const label = preview
    ? t('preview', { scene: t(`scene.${shown}`) })
    : live
      ? sky.from ? t('coming', { temp: sky.temp, scene: t(`scene.${sky.scene}`), time: hourLabel(sky.from) }) : t('now', { temp: sky.temp, scene: t(`scene.${sky.scene}`) })
      : t('fallback')

  return (
    <div className={s.weather}>
      <span className={s.weatherNow} aria-live="polite"><Icon size={14} strokeWidth={1.75} aria-hidden="true" />{label}</span>
      <button type="button" className={s.weatherBtn} onClick={next} title={t('cycle')} aria-label={t('cycle')}>
        <Shuffle size={13} aria-hidden="true" />
      </button>
      {preview && <button type="button" className={s.weatherBtn} onClick={() => setShown(sky.scene)}>{t('live')}</button>}
    </div>
  )
}
