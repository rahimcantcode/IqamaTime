import { dallasDate, dallasMinutes } from './dallas-date'
import { inspectSchedules, roster } from '../scripts/health'
import coordinates from '../data/dfw-coordinates.json'
import { parseTime } from './prayer-utils'
import type { AdhanTimes, MasjidWithPrayers, PrayerTimes } from '../types'
import type { FeedEvent } from './updates/feed'

const directory = new Map(roster.map(s => [s.name, s]))
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
const prayers = ['fajr','dhuhr','asr','maghrib','isha'] as const

function identifier(raw: string) {
  if (typeof raw !== 'string' || !uuid.test(raw)) throw Error('Invalid public identifier')
  return raw
}

function timestamp(raw: string, now: Date) {
  if (typeof raw !== 'string' || !/^\d{4}-\d\d-\d\dT/.test(raw) ||
      !Number.isFinite(Date.parse(raw)) || Date.parse(raw) > now.getTime()+60000) {
    throw Error('Invalid source timestamp')
  }
  return raw
}

// One hour of scheduling grace after each expected full refresh.
// A newer upload must never reset the age of an old schedule.
function dueMinute(now: Date) {
  const day = new Date(dallasDate(now)+'T12:00:00Z').getUTCDay()
  const runs = [12,192]
  if (day === 4) runs.push(1155)
  if (day === 5) runs.push(460,610)
  return runs.filter(m => m+60 <= dallasMinutes(now)).at(-1) ?? 0
}

function schedule(t: PrayerTimes, source: string, now: Date, due: number): PrayerTimes {
  const checked = new Date(timestamp(t.scraped_at,now))
  if (dallasDate(checked) !== dallasDate(now) || dallasMinutes(checked) < due) {
    throw Error('Source missed the latest refresh')
  }
  for (const value of [t.fajr,t.dhuhr,t.asr,t.maghrib,t.isha,t.jummah1,t.jummah2,t.jummah3]) {
    if (value !== null && (typeof value !== 'string' || value.length > 10)) throw Error('Invalid time')
  }
  return {
    id: identifier(t.id), masjid_id: identifier(t.masjid_id), date:t.date,
    fajr:t.fajr, dhuhr:t.dhuhr, asr:t.asr, maghrib:t.maghrib, isha:t.isha,
    jummah1:t.jummah1, jummah2:t.jummah2, jummah3:t.jummah3,
    friday_date:t.jummah1 ? t.friday_date : undefined, scraped_at:t.scraped_at, source_url:source,
  }
}

export function publicSchedules(input: MasjidWithPrayers[], now: Date) {
  if (!Array.isArray(input) || input.length !== roster.length) throw Error('Incomplete roster')
  const due = dueMinute(now)
  const rows = input.map((r): MasjidWithPrayers => {
    const s = directory.get(r.name)
    if (!s || r.active !== true || !r.prayer_times || r.friday_only !== (s.adapter === 'friday-only')) {
      throw Error('Unknown or missing schedule')
    }
    // Reconstruct trusted links and labels from the reviewed directory.
    return {
      id:identifier(r.id), name:s.name, city:s.city, website_url:s.url, active:true,
      created_at:timestamp(r.created_at,now), friday_only:r.friday_only,
      friday_kind:s.friday, friday_conflict:!!s.fridayConflict, friday_note:s.fridayNote,
      friday_venue:s.fridayVenue, prayer_times:schedule(r.prayer_times,s.url,now,due),
    }
  })
  const report = inspectSchedules(rows.filter(r => !r.friday_only),rows.filter(r => r.friday_only),dallasDate(now))
  if (new Set(rows.map(r => r.id)).size !== rows.length || report.errors.length) {
    throw Error('Invalid schedule or roster')
  }
  return rows
}

function publicLink(value: string) {
  if (typeof value !== 'string' || value.length > 2048) throw Error('Invalid event URL')
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password ||
      [...url.searchParams.keys()].some(k => /token|secret|signature|password|api[_-]?key/i.test(k))) {
    throw Error('Unsafe event URL')
  }
  return url.href
}

function field(value: string | null) {
  if (value !== null && (typeof value !== 'string' || value.length > 16000)) throw Error('Invalid event field')
  return value
}

export function publicEvents(input: FeedEvent[], now: Date): FeedEvent[] {
  if (!Array.isArray(input) || input.length > 250) throw Error('Invalid event count')
  return input.map(e => {
    if (!field(e.title) || !field(e.source_name) || (e.event_date !== null &&
      (typeof e.event_date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(e.event_date) || e.event_date < dallasDate(now)))) {
      throw Error('Invalid event')
    }
    return {
      id:identifier(e.id), title:e.title, event_date:e.event_date, event_time:field(e.event_time),
      location:field(e.location), speakers:field(e.speakers), description:field(e.description),
      source_name:e.source_name, source_url:publicLink(e.source_url),
      image_url:e.image_url === null ? null : publicLink(e.image_url),
      scraped_at:timestamp(e.scraped_at ?? '',now),
      masjids:e.masjids && field(e.masjids.name) ? { name:e.masjids.name } : null,
    }
  })
}

export function publicAdhan(input: AdhanTimes): AdhanTimes | null {
  let previous = -1
  for (const key of prayers) {
    const value = input[key]
    const time = typeof value === 'string' && value.length < 10 && parseTime(value)
    if (!time || time[0]*60+time[1] <= previous) return null
    previous = time[0]*60+time[1]
  }
  const { fajr, dhuhr, asr, maghrib, isha } = input
  return { fajr, dhuhr, asr, maghrib, isha }
}

export function makeFeed(rows: MasjidWithPrayers[], events: FeedEvent[] | null, adhan: AdhanTimes | null, now: Date) {
  return {
    version:1, date:dallasDate(now), zone:'America/Chicago', schedules:publicSchedules(rows,now),
    coordinates, adhan:adhan && publicAdhan(adhan), events:events && publicEvents(events,now),
  }
}

export type PublicFeed = ReturnType<typeof makeFeed>

export function decodeFeed(raw: unknown, now: Date): PublicFeed {
  const data = raw as PublicFeed
  if (data?.version !== 1 || data.date !== dallasDate(now) || data.zone !== 'America/Chicago') {
    throw Error('Wrong calendar day or feed version')
  }
  return makeFeed(data.schedules,data.events,data.adhan,now)
}

// A malformed listing should never prevent delivery of other public events.
export function exportEvents(input: FeedEvent[], now: Date): FeedEvent[] {
  if (!Array.isArray(input) || input.length > 250) throw Error('Invalid event count')
  const events = input.flatMap(event => {
    try { return publicEvents([event],now) } catch { return [] }
  })
  if (input.length && !events.length) throw Error('No valid events')
  return events
}
