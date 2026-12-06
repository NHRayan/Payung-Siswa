// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { pickSky, sceneFor, hourLabel, type Forecast } from '../weather-scene'

const hours = (codes: number[], rain: number[] = codes.map(() => 0), wind: number[] = codes.map(() => 8)) => ({
  time: codes.map((_, i) => `2026-12-06T${String(13 + i).padStart(2, '0')}:00`),
  weather_code: codes, precipitation_probability: rain, wind_speed_10m: wind, is_day: codes.map(() => 1), apparent_temperature: codes.map(() => 33),
})
const sunnyNow: Forecast['current'] = { time: '2026-12-06T13:20', temperature_2m: 31.4, apparent_temperature: 35, weather_code: 1, wind_speed_10m: 9, is_day: 1, precipitation: 0 }

describe('sceneFor', () => {
  it('maps WMO codes to scenes', () => {
    expect(sceneFor(95, true, 5, 30)).toBe('thunder')
    expect(sceneFor(63, true, 5, 30)).toBe('rain')
    expect(sceneFor(53, true, 5, 30)).toBe('drizzle')
    expect(sceneFor(1, true, 30, 30)).toBe('wind')
    expect(sceneFor(0, true, 5, 36)).toBe('hot')
    expect(sceneFor(2, true, 5, 30)).toBe('sun')
    expect(sceneFor(3, true, 5, 30)).toBe('cloud')
    expect(sceneFor(0, false, 5, 27)).toBe('night')
  })
})

describe('pickSky', () => {
  it('shows the afternoon thunderstorm that is coming', () => {
    const sky = pickSky({ current: sunnyNow, hourly: hours([1, 1, 2, 95, 95, 61]) })
    expect(sky).toMatchObject({ scene: 'thunder', now: 'hot', from: '16:00', temp: 31, source: 'open-meteo' })
  })

  it('stays with the weather now when nothing bigger is coming', () => {
    const sky = pickSky({ current: sunnyNow, hourly: hours([1, 1, 1, 2, 2, 2]) })
    expect(sky).toMatchObject({ scene: 'hot', from: null })
  })

  it('treats a high chance of rain as rain', () => {
    const sky = pickSky({ current: { ...sunnyNow, apparent_temperature: 30 }, hourly: hours([2, 2, 3, 3], [10, 30, 80, 90]) })
    expect(sky.scene).toBe('rain')
    expect(hourLabel(sky.from!)).toBe('3 pm')
  })
})

describe('forecast details for the weather card', () => {
  it('returns the next six hours, feels-like, wind and the highest rain chance', () => {
    const sky = pickSky({ current: sunnyNow, hourly: { ...hours([1, 1, 2, 95, 95, 61], [0, 10, 20, 80, 90, 60]), temperature_2m: [31, 32, 32, 29, 28, 28] } })
    expect(sky.hours).toHaveLength(6)
    expect(sky.hours![0]).toMatchObject({ time: '13:00', temp: 31, rain: 0 })
    expect(sky.hours![4]).toMatchObject({ scene: 'thunder', rain: 90 })
    expect(sky).toMatchObject({ feels: 35, wind: 9, rainChance: 90 })
  })
})
