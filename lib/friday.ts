import { parseTime } from './prayer-utils'
import { dallasDate, dallasMinutes, previousDate } from './dallas-date'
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

// The next advertised service can be a second or third sitting at another masjid.
export function upcomingFridayService(rows: {prayer_times: PrayerTimes | null, friday_conflict?: boolean, friday_kind?: string}[], now: Date) {
  const today = dallasDate(now)
  if (nextFriday(today) !== today) return null
  const minute = dallasMinutes(now)
  let earliest = Infinity
  let result: string | null = null
  for (const {prayer_times:t, friday_conflict, friday_kind} of rows) {
    if (friday_conflict || /\b(?:adhan|azan|athan)\b/i.test(friday_kind ?? '')) continue
    if (!t || t.date !== today || (t.friday_date && t.friday_date !== today)) continue
    for (const raw of [t.jummah1, t.jummah2, t.jummah3]) {
      const parts = raw && parseTime(raw)
      if (!parts) continue
      const value = parts[0] * 60 + parts[1]
      if (value >= minute && value < earliest) {
        earliest = value
        result = raw
      }
    }
  }
  return result
}
