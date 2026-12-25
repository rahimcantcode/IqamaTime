import type { MasjidWithPrayers } from '../types'
import coordinates from '../data/dfw-coordinates.json'
import { dallasDate } from './dallas-date'

export type Point = { latitude: number, longitude: number }

const places: Record<string, number[]> = coordinates

export function distanceMiles(a: Point, b: Point): number {
  const radians = Math.PI / 180
  const x = Math.sin((b.latitude - a.latitude) * radians / 2) ** 2 +
    Math.cos(a.latitude * radians) * Math.cos(b.latitude * radians) *
    Math.sin((b.longitude - a.longitude) * radians / 2) ** 2
  return 3958.8 * 2 * Math.asin(Math.sqrt(Math.min(1, x)))
}

export function hasCurrentLocation(row: MasjidWithPrayers, today: string, locations = places) {
  const t = row.prayer_times
  const friday = new Date(today + 'T12:00:00Z').getUTCDay() === 5
  return Boolean(row.active && !row.friday_only && locations[row.name] && t && t.date === today &&
    t.fajr && (t.dhuhr || (friday && t.jummah1)) && t.asr && t.maghrib && t.isha)
}

// Wait for a complete daily refresh before offering to replace an existing list.
// Manual Nearby still works with any available current schedules during an outage.
export function readyForNearbyOffer(rows: MasjidWithPrayers[], today: string, locations = places) {
  const current = new Set(rows.filter(row => hasCurrentLocation(row,today,locations)).map(row=>row.name))
  return current.size >= 10 && Object.keys(locations).every(name=>current.has(name))
}

export function nearestMasjids(rows: MasjidWithPrayers[], point: Point, today = dallasDate(), locations = places) {
  if (!Number.isFinite(point.latitude) || !Number.isFinite(point.longitude) ||
    Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180) throw Error('Invalid location.')
  const candidates = rows.flatMap(row => {
    if (!hasCurrentLocation(row, today, locations)) return []
    const coords = locations[row.name]
    const [latitude, longitude] = coords
    return [{ id: row.id, miles: distanceMiles(point, {latitude, longitude}) }]
  }).sort((a,b) => a.miles - b.miles || a.id.localeCompare(b.id))
  if (!candidates.length) throw Error('No current schedules available. Your selection is unchanged.')
  if (candidates[0].miles > 80) throw Error('We currently cover Dallas and Fort Worth. Try a DFW ZIP code.')
  return candidates.slice(0, 10).map(x => x.id)
}

export async function locateZip(zip: string): Promise<Point> {
  if (!/^\d{5}$/.test(zip)) throw Error('Enter a five-digit ZIP code.')
  const res = await fetch('https://api.zippopotam.us/us/' + zip, {
    referrerPolicy: 'no-referrer', credentials: 'omit', signal: AbortSignal.timeout(9000)
  })
  if (!res.ok) throw Error('ZIP lookup failed. Check the ZIP or try device location.')
  const place = (await res.json()).places?.[0]
  if (!place?.latitude || !place.longitude) throw Error('No location found for that ZIP.')
  return { latitude: Number(place.latitude), longitude: Number(place.longitude) }
}

export function locateDevice(): Promise<Point> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(Error('Location unavailable. Enter your ZIP instead.'))
    navigator.geolocation.getCurrentPosition(
      position => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => reject(Error('Location unavailable. Enter your ZIP instead.')),
      { timeout: 12000, maximumAge: 60000, enableHighAccuracy: false })
  })
}
