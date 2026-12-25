import { previousDate } from './dallas-date'
import type { PrayerTimes } from '../types'

export function nextFriday(date: string) {
  const d = new Date(date + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + (5 - d.getUTCDay() + 7) % 7)
  return d.toISOString().slice(0, 10)
}

// A Friday ends a schedule window. Never transfer its services to the following week.
export function mergeTimes(rows: PrayerTimes[], id: string, today: string): PrayerTimes | null {
  const own = rows.filter(t => t.masjid_id === id)
  const current = own.find(t => t.date === today) ?? own.find(t => t.date === previousDate(today))
  if (!current) return null
  const friday = own.filter(t => t.date <= today && nextFriday(t.date) === nextFriday(today) && t.jummah1)
    .sort((a,b) => b.date.localeCompare(a.date))[0]
  return { ...current, jummah1: friday?.jummah1 ?? null, jummah2: friday?.jummah2 ?? null,
    jummah3: friday?.jummah3 ?? null, friday_date: friday?.date }
}
