import { dallasDate, dallasMinutes } from '../../lib/dallas-date'
import { decodeFeed, makeFeed, type PublicFeed } from '../../lib/public-feed'
import { parseTime } from '../../lib/prayer-utils'
import { nextFriday } from '../../lib/friday'
import type { MasjidWithPrayers, PrayerKey } from '../../types'

export const site = 'https://iqamatime-v2.vercel.app'
export const primary = 'https://iqamatime-data.abderrahimlat.workers.dev/v1/dfw.json'
export type Snapshot = { data: PublicFeed; source: 'feed' | 'origin' | 'saved'; received: number }
export type Row = MasjidWithPrayers
const limit = 2 * 1024 * 1024
type Reader = (uri: string) => Promise<unknown>

export async function readJSON(uri: string, timeout = 8000): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(uri, { credentials: 'omit', signal: controller.signal })
    if (
      !response.ok ||
      (response.url && response.url !== uri) ||
      !/^application\/json\b/i.test(response.headers.get('content-type') ?? '') ||
      Number(response.headers.get('content-length')) > limit
    )
      throw Error('Bad public response')
    const body = await response.text()
    if (body.length > limit) throw Error('Response too large')
    return JSON.parse(body)
  } finally {
    clearTimeout(timer)
  }
}

// The saved envelope must have passed validation at the time it was received.
// A later refresh deadline can make it a labelled offline copy, never tomorrow's schedule.
export function restore(raw: string | null, now: Date): Snapshot | null {
  if (!raw || raw.length > limit) return null
  try {
    const { data, received } = JSON.parse(raw)
    if (
      !Number.isFinite(received) ||
      received > +now ||
      dallasDate(new Date(received)) !== dallasDate(now)
    )
      return null
    return { data: decodeFeed(data, new Date(received)), received, source: 'saved' }
  } catch {
    return null
  }
}

export function current(snapshot: Snapshot | null, now: Date) {
  return snapshot?.data.date === dallasDate(now) ? snapshot : null
}

export async function load(
  read: Reader = readJSON,
  clock = () => new Date(),
  cached: Snapshot | null = null,
): Promise<Snapshot> {
  const check = (data: PublicFeed, now: Date, source: Snapshot['source']): Snapshot => {
    const previous = current(cached, now)
    if (previous) {
      const stamps = new Map(
        previous.data.schedules.map((r) => [r.id, Date.parse(r.prayer_times!.scraped_at)]),
      )
      if (
        data.schedules.some((r) => Date.parse(r.prayer_times!.scraped_at) < (stamps.get(r.id) ?? 0))
      ) {
        throw Error('Older snapshot')
      }
    }
    return { data, source, received: +now }
  }
  try {
    const raw = await read(primary)
    const now = clock()
    return check(decodeFeed(raw, now), now, 'feed')
  } catch {
    const [daily, extra] = await Promise.all([
      read(site + '/api/prayers'),
      read(site + '/api/prayers?schedule=friday-only'),
    ])
    if (
      !Array.isArray(daily) ||
      !Array.isArray(extra) ||
      daily.some((r) => r.friday_only) ||
      extra.some((r) => !r.friday_only)
    )
      throw Error('Invalid roster')
    const now = clock()
    const prior = current(cached, now)?.data
    return check(
      makeFeed([...daily, ...extra], prior?.events ?? null, prior?.adhan ?? null, now),
      now,
      'origin',
    )
  }
}

export function minutes(value?: string | null) {
  const p = value && parseTime(value)
  return p ? p[0] * 60 + p[1] : Infinity
}

export function services(row: Row, key: PrayerKey, now: Date) {
  return servicesOn(row, key, dallasDate(now))
}

function servicesOn(row: Row, key: PrayerKey, date: string) {
  const t = row.prayer_times
  if (!t || t.date !== date) return []
  if (key !== 'jummah') return t[key] ? [t[key]] : []
  if (
    row.friday_conflict ||
    !t.friday_date ||
    t.friday_date > date ||
    nextFriday(t.friday_date) !== nextFriday(date) ||
    (date === nextFriday(date) && t.friday_date !== date) ||
    /adhan|azan|athan/i.test(row.friday_kind ?? '')
  )
    return []
  return [t.jummah1, t.jummah2, t.jummah3].filter((x): x is string => !!x)
}

export function compareRows(rows: Row[], key: PrayerKey, now: Date) {
  const minute = dallasMinutes(now)
  const date = dallasDate(now)
  const today = key !== 'jummah' || nextFriday(date) === date
  return rows
    .filter((row) => key === 'jummah' || !row.friday_only)
    .map((row) => {
      const times = servicesOn(row, key, date).map((value) => ({
        value,
        past: today && minutes(value) < minute,
      }))
      const next = times.find((t) => !t.past)
      return { row, times, order: next ? minutes(next.value) : times.length ? 1500 : 1600 }
    })
    .sort((a, b) => a.order - b.order || a.row.name.localeCompare(b.row.name))
}
