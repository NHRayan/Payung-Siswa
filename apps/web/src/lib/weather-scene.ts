// Author: Nahid Hasan Rayan (NHR)
// Turns the Kuala Lumpur forecast into the landing page's sky. The most notable weather in the
// next six hours wins, so the page shows what is coming, not only what is outside right now.

export const SCENES = ['thunder', 'rain', 'drizzle', 'wind', 'hot', 'sun', 'cloud', 'night'] as const
export type Scene = (typeof SCENES)[number]

/** Higher wins when choosing what the next hours look like. */
const RANK: Record<Scene, number> = { thunder: 7, rain: 6, wind: 5, drizzle: 4, hot: 3, sun: 2, cloud: 1, night: 0 }

export interface Forecast {
  current: { time: string; temperature_2m: number; apparent_temperature: number; weather_code: number; wind_speed_10m: number; is_day: number; precipitation: number }
  hourly: { time: string[]; weather_code: number[]; precipitation_probability: (number | null)[]; wind_speed_10m: number[]; is_day?: number[]; apparent_temperature?: number[]; temperature_2m?: number[] }
}

export interface SkyHour { time: string; scene: Scene; temp: number; rain: number }

export interface Sky {
  scene: Scene
  /** Today's conditions, for the label. */
  now: Scene
  /** When the shown scene is still to come: the local hour it starts ("16:00"). */
  from: string | null
  temp: number
  /** Feels-like temperature and wind (km/h) right now. */
  feels?: number
  wind?: number
  /** Highest chance of rain in the next six hours, 0 to 100. */
  rainChance?: number
  /** The next six hours, for the forecast strip. */
  hours?: SkyHour[]
  source: 'open-meteo' | 'default'
}

export const DEFAULT_SKY: Sky = { scene: 'rain', now: 'rain', from: null, temp: 30, hours: [], source: 'default' }

/** One hour's weather as a scene. WMO weather codes, wind in km/h. */
export function sceneFor(code: number, isDay: boolean, wind: number, feels: number, rainChance = 0): Scene {
  if (code >= 95) return 'thunder'
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82) || rainChance >= 70) return 'rain'
  if ((code >= 51 && code <= 57) || rainChance >= 50) return 'drizzle'
  if (wind >= 25) return 'wind'
  if (!isDay) return code === 3 || code === 45 || code === 48 ? 'cloud' : 'night'
  if (code <= 1 && feels >= 34) return 'hot'
  if (code <= 2) return 'sun'
  return 'cloud'
}

export function pickSky(f: Forecast, hoursAhead = 6): Sky {
  const c = f.current
  const now = sceneFor(c.weather_code, c.is_day === 1, c.wind_speed_10m, c.apparent_temperature, c.precipitation > 0.2 ? 70 : 0)
  const start = Math.max(0, f.hourly.time.findIndex((t) => t >= c.time.slice(0, 13)))
  let best: { scene: Scene; at: string | null } = { scene: now, at: null }
  const hours: SkyHour[] = []
  let rainChance = 0
  for (let i = start; i < Math.min(f.hourly.time.length, start + hoursAhead); i++) {
    const hour = f.hourly.time[i]!
    const isDay = (f.hourly.is_day?.[i] ?? c.is_day) === 1
    const rain = f.hourly.precipitation_probability[i] ?? 0
    const feels = f.hourly.apparent_temperature?.[i] ?? c.apparent_temperature
    const s = sceneFor(f.hourly.weather_code[i] ?? 0, isDay, f.hourly.wind_speed_10m[i] ?? 0, feels, rain)
    hours.push({ time: hour.slice(11, 16), scene: s, temp: Math.round(f.hourly.temperature_2m?.[i] ?? feels), rain: Math.round(rain) })
    rainChance = Math.max(rainChance, rain)
    if (RANK[s] > RANK[best.scene]) best = { scene: s, at: hour.slice(11, 16) }
  }
  return {
    scene: best.scene, now, from: best.at, temp: Math.round(c.temperature_2m),
    feels: Math.round(c.apparent_temperature), wind: Math.round(c.wind_speed_10m), rainChance: Math.round(rainChance), hours,
    source: 'open-meteo',
  }
}

/** "4 pm" from "16:00". */
export function hourLabel(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2))
  if (h === 0) return '12 am'
  if (h === 12) return '12 pm'
  return h < 12 ? `${h} am` : `${h - 12} pm`
}
