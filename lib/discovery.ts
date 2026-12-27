import type { MasjidWithPrayers, PrayerKey } from '../types'
import coordinates from '../data/dfw-coordinates.json'
import { parseTime } from './prayer-utils'
import { dallasDate, dallasMinutes } from './dallas-date'

const points: Record<string, number[]> = coordinates

export function mapPoint(name: string): [number, number] | null {
  const xy = Object.hasOwn(points, name) ? points[name] : null
  if (!xy || xy.length !== 2) return null
  const [lat, lng] = xy
  return lat >= 32 && lat <= 34 && lng >= -98.5 && lng <= -95 ? [lat, lng] : null
}

export function discoveryRows(rows: MasjidWithPrayers[], prayer: PrayerKey, now: Date) {
  const today = dallasDate(now)
  const minute = dallasMinutes(now)
  return rows.filter(row => row.active && !row.friday_only).map(row => {
    const t = row.prayer_times
    const friday = prayer === 'jummah'
    const times = !t || t.date !== today ? [] : friday
      ? !row.friday_conflict && t.friday_date === today ? [t.jummah1, t.jummah2, t.jummah3] : []
      : [t[prayer]]
    const valid = times.flatMap(value => {
      const parts = value && parseTime(value.replace(/^~/, ''))
      return parts && value ? [{value, minutes: parts[0]*60 + parts[1]}] : []
    }).sort((a,b) => a.minutes - b.minutes)
    const next = valid.find(x => x.minutes >= minute)
    return {
      row, point: friday && row.friday_venue ? null : mapPoint(row.name),
      time: next?.value ?? (valid.length ? 'Past' : 'Verify'),
      minutes: next?.minutes ?? Infinity,
    }
  }).sort((a,b) => a.minutes - b.minutes || a.row.name.localeCompare(b.row.name))
}

export type Place = ReturnType<typeof discoveryRows>[number]
