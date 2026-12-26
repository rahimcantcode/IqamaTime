import catalog from '../data/dfw.json'
import { mergeTimes, nextFriday } from './friday'
import type { Masjid, PrayerTimes, MasjidWithPrayers } from '../types'

const byName = new Map(catalog.map(s => [s.name,s]))

export function withSchedule(masjid: Masjid, times: PrayerTimes[], today: string): MasjidWithPrayers {
  const source = byName.get(masjid.name)
  const fridayOnly = source?.adapter === 'friday-only'
  const latest = fridayOnly && times.filter(t => t.masjid_id === masjid.id && t.date <= today &&
    nextFriday(t.date) === nextFriday(today) && t.jummah1).sort((a,b) => b.date.localeCompare(a.date))[0]
  const schedule = fridayOnly ? (latest ? {...latest,friday_date:latest.date} : null) : mergeTimes(times,masjid.id,today)
  // Also suppress disputed services from previously saved rows and older clients.
  const conflict = source?.fridayConflict === true
  return {
    ...masjid,
    friday_only: fridayOnly,
    friday_kind: source?.friday,
    friday_venue: source?.fridayVenue,
    friday_note: source?.fridayNote,
    friday_conflict: conflict,
    prayer_times: conflict && schedule ? {
      ...schedule, jummah1:null, jummah2:null, jummah3:null, friday_date:undefined,
    } : schedule,
  }
}
