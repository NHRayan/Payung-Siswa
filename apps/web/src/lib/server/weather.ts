// Author: Nahid Hasan Rayan (NHR)
// The KL forecast for the landing sky, from Open-Meteo (free, no key). Cached for 30 minutes and
// never allowed to slow the page: on any problem the sky is the brand's default rain.
import { DEFAULT_SKY, pickSky, type Forecast, type Sky } from '@/lib/weather-scene'

const URL_KL = 'https://api.open-meteo.com/v1/forecast?latitude=3.1727&longitude=101.7225'
  + '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day,precipitation'
  + '&hourly=weather_code,precipitation_probability,wind_speed_10m,is_day,apparent_temperature,temperature_2m'
  + '&forecast_hours=12&timezone=Asia%2FKuala_Lumpur'

export async function klSky(fetchImpl: typeof fetch = fetch): Promise<Sky> {
  try {
    const res = await fetchImpl(URL_KL, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(2500) } as RequestInit)
    if (!res.ok) return DEFAULT_SKY
    const data = (await res.json()) as Forecast
    if (!data?.current || !data?.hourly?.time?.length) return DEFAULT_SKY
    return pickSky(data)
  } catch {
    return DEFAULT_SKY
  }
}
