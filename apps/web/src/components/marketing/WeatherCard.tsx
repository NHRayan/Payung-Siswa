// Author: Nahid Hasan Rayan (NHR)
'use client'
// The live Kuala Lumpur forecast behind the landing sky: what it is now, the next six hours, and
// what that means for a student heading to campus. The sky above it follows the same forecast,
// and the shuffle button previews every sky.
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { CloudLightning, CloudRain, CloudDrizzle, Wind, Sun, Flame, Cloud, MoonStar, Shuffle, Droplets, Thermometer, Radio } from 'lucide-react'
import { SCENE_EVENT } from '@/components/ui/ascii-monsoon'
import { SCENES, hourLabel, type Scene, type Sky } from '@/lib/weather-scene'
import s from '@/styles/landing.module.css'

export const SCENE_ICON: Record<Scene, typeof Sun> = { thunder: CloudLightning, rain: CloudRain, drizzle: CloudDrizzle, wind: Wind, hot: Flame, sun: Sun, cloud: Cloud, night: MoonStar }

export function WeatherCard({ sky }: { sky: Sky }) {
  const t = useTranslations('home4.weather')
  const [shown, setShown] = useState<Scene>(sky.scene)
  const preview = shown !== sky.scene
  const live = sky.source === 'open-meteo'

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(SCENE_EVENT, { detail: shown }))
    document.getElementById('sky')?.setAttribute('data-sky', shown)
  }, [shown])

  const next = () => setShown((cur) => SCENES[(SCENES.indexOf(cur) + 1) % SCENES.length]!)
  const Icon = SCENE_ICON[shown]
  const headline = preview
    ? t('preview', { scene: t(`scene.${shown}`) })
    : sky.from ? t('comingShort', { scene: t(`scene.${sky.scene}`), time: hourLabel(sky.from) }) : t(`scene.${sky.now}`)

  return (
    <aside className={s.wx} data-scene={shown} aria-label={t('title')}>
      <div className={s.wxTop}>
        <span className={s.wxPlace}>
          <Radio size={12} aria-hidden="true" className={live ? s.wxLive : undefined} />
          {live ? t('liveLabel') : t('offlineLabel')}
        </span>
        <span className={s.wxBtns}>
          {preview && <button type="button" className={s.weatherBtn} onClick={() => setShown(sky.scene)}>{t('live')}</button>}
          <button type="button" className={s.weatherBtn} onClick={next} title={t('cycle')} aria-label={t('cycle')}><Shuffle size={13} aria-hidden="true" /></button>
        </span>
      </div>

      <div className={s.wxNow} aria-live="polite">
        <span className={s.wxIcon}><Icon size={34} strokeWidth={1.4} aria-hidden="true" /></span>
        {live && !preview && <span className={s.wxTemp}>{sky.temp}°</span>}
        <span className={s.wxText}>
          <b>{headline}</b>
          {live && !preview && (
            <small>
              <Thermometer size={12} aria-hidden="true" /> {t('feels', { n: sky.feels ?? sky.temp })}
              <Wind size={12} aria-hidden="true" /> {t('wind', { n: sky.wind ?? 0 })}
              <Droplets size={12} aria-hidden="true" /> {t('rain', { n: sky.rainChance ?? 0 })}
            </small>
          )}
        </span>
      </div>

      {live && !preview && (sky.hours?.length ?? 0) > 0 && (
        <ol className={s.wxHours} aria-label={t('next6')}>
          {sky.hours!.map((h) => {
            const H = SCENE_ICON[h.scene]
            return (
              <li key={h.time}>
                <span>{hourLabel(h.time)}</span>
                <H size={18} strokeWidth={1.5} aria-label={t(`scene.${h.scene}`)} />
                <b>{h.temp}°</b>
                <small>{h.rain}%</small>
              </li>
            )
          })}
        </ol>
      )}

      <p className={s.wxTip}>{!live && !preview ? t('tip.offline') : t(`tip.${shown}`)}</p>
    </aside>
  )
}
