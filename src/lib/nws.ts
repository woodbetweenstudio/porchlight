import { hazardFromEvent } from './priority'
import type { Hazard } from './types'

export interface WeatherAlert { id: string; event: string; severity: string; headline: string; ends: string | null; hazard: Hazard }

/** Active National Weather Service alerts for a point (free, no key, CORS-enabled). */
export async function fetchAlerts(lat: number, lon: number, signal?: AbortSignal): Promise<WeatherAlert[]> {
  const url = 'https://api.weather.gov/alerts/active?point=' + lat.toFixed(4) + ',' + lon.toFixed(4)
  const res = await fetch(url, { headers: { Accept: 'application/geo+json' }, signal })
  if (!res.ok) throw new Error('National Weather Service returned ' + res.status)
  const body = (await res.json()) as { features?: { id: string; properties: Record<string, string | null> }[] }
  return parseAlerts(body)
}

export function parseAlerts(body: { features?: { id: string; properties: Record<string, string | null> }[] }): WeatherAlert[] {
  const order = ['Extreme', 'Severe', 'Moderate', 'Minor', 'Unknown']
  return (body.features ?? [])
    .map((f) => ({
      id: f.id,
      event: f.properties.event ?? 'Weather alert',
      severity: f.properties.severity ?? 'Unknown',
      headline: f.properties.headline ?? '',
      ends: f.properties.ends ?? f.properties.expires ?? null,
      hazard: hazardFromEvent(f.properties.event ?? ''),
    }))
    .sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity))
}
