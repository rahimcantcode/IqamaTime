import { dallasDate } from './dallas-date'
import type { MasjidWithPrayers } from '../types'

export const offlineKey = 'iqamatime:public-schedules:v1'

// Only public, same-day times. Never write a dashboard, session, location or favorites list.
export function offlineSchedules(rows: MasjidWithPrayers[], now: Date) {
  const date = dallasDate(now)
  const friday = new Date(date+'T12:00:00Z').getUTCDay() === 5
  return rows.flatMap(({name, id, friday_only, friday_kind, friday_conflict, prayer_times:t}) => {
    if (!t || t.date !== date || t.masjid_id !== id || !Number.isFinite(Date.parse(t.scraped_at)) ||
        dallasDate(new Date(t.scraped_at)) !== date || Date.parse(t.scraped_at) > +now+60000) return []
    const times: [string,string][] = []
    if (!friday_only) {
      for (const key of ['fajr','dhuhr','asr','maghrib','isha'] as const) {
        if (t[key]) times.push([key,t[key]])
      }
    }
    if (friday && !friday_conflict && t.friday_date === date && friday_kind !== 'First adhan') {
      for (const time of [t.jummah1,t.jummah2,t.jummah3]) {
        if (time) times.push([friday_kind || 'Friday service',time])
      }
    }
    return times.length ? [{name,date,checked:t.scraped_at,times}] : []
  })
}
