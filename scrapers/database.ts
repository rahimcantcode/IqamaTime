import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import type { WebSocketLikeConstructor } from '@supabase/realtime-js'
import { logger } from './logger'
import WebSocket from 'ws'
import { dallasDate } from '../lib/dallas-date'
import catalog from '../data/dfw.json'
import { validatePrayerTimes } from './validation'

export interface ScrapedPrayerTimes {
  masjidName: string
  date: string
  fajr:    string | null
  dhuhr:   string | null
  asr:     string | null
  maghrib: string | null
  isha:    string | null
  jummah1: string | null
  jummah2: string | null
  jummah3: string | null
  sourceUrl?: string
}

export interface ScrapedCommunityEvent {
  title: string
  eventDate: string | null
  eventTime: string | null
  location: string | null
  speakers: string | null
  description: string | null
  imageUrl: string | null
  sourceUrl: string
  sourceName: string
}

/** Convenience type for time fields only */
export type TimesOnly = Pick<ScrapedPrayerTimes, 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'jummah1' | 'jummah2' | 'jummah3'>

export function getSupabase() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  }

  return createClient(url, key, {
    realtime: { transport: WebSocket as unknown as WebSocketLikeConstructor },
  })
}

export async function ensureMasjid(input: {
  name: string
  city: string
  websiteUrl: string
}): Promise<string | null> {
  if (process.env.SCRAPE_DRY_RUN === '1') return 'dry-run'
  const supabase = getSupabase()

  // Upsert on name (requires masjids_name_unique constraint).
  // Always sets active=true so a previously-deactivated masjid is restored.
  const { data, error } = await supabase
    .from('masjids')
    .upsert(
      { name: input.name, city: input.city, website_url: input.websiteUrl, active: true },
      { onConflict: 'name', ignoreDuplicates: false }
    )
    .select('id')
    .single()

  if (error) {
    logger.error(input.name, `Masjid upsert failed: ${error.message}`)
    throw error
  }

  return data?.id ?? null
}

export async function replaceCommunityEventsForSource(input: {
  masjidName: string
  sourceName: string
  events: ScrapedCommunityEvent[]
  // Only a complete source snapshot may retire listings absent from that snapshot.
  cancelledUrls?: string[]
  retireMissing?: boolean
}, clientFactory = getSupabase): Promise<void> {
  if (!input.events.length && !input.cancelledUrls?.length) throw new Error(`${input.sourceName}: no events parsed; preserving previous feed`)
  if (process.env.SCRAPE_DRY_RUN === '1') {
    console.log('EVENTS_RESULT ' + JSON.stringify({ source: input.sourceName, events: input.events }))
    return
  }
  const supabase = clientFactory()
  if (!input.events.length) {
    const { error } = await supabase.from('community_events').update({ active: false })
      .eq('source_name', input.sourceName).in('source_url', input.cancelledUrls!)
    if (error) throw error
    return
  }
  const { data: masjid, error: masjidErr } = await supabase.from('masjids').select('id').eq('name', input.masjidName).maybeSingle()
  if (masjidErr || !masjid) throw new Error(`Masjid not found for events: ${input.masjidName}`)

  const rows = input.events.map(event => ({
    masjid_id: masjid.id, title: event.title, event_date: event.eventDate,
    event_time: event.eventTime, location: event.location, speakers: event.speakers,
    description: event.description, image_url: event.imageUrl, source_url: event.sourceUrl,
    source_name: input.sourceName, active: true, scraped_at: new Date().toISOString(),
    content_hash: createHash('sha256').update([input.sourceName, event.title, event.eventDate || '', event.eventTime || ''].join('|')).digest('hex'),
  }))
  // Insert first: a failed refresh must never erase the last usable feed.
  const { error } = await supabase.from('community_events').upsert(rows, { onConflict: 'content_hash' })
  if (error) throw error
  if (input.cancelledUrls?.length) {
    const { error: cancellationError } = await supabase.from('community_events').update({ active: false })
      .eq('source_name', input.sourceName).in('source_url', input.cancelledUrls)
    if (cancellationError) throw cancellationError
  }
  if (input.retireMissing) {
    const { error: cleanupError } = await supabase.from('community_events').update({ active: false })
      .eq('source_name', input.sourceName)
      .or(`content_hash.is.null,content_hash.not.in.(${rows.map(row => row.content_hash).join(',')})`)
    if (cleanupError) throw cleanupError
  }
}

export async function upsertPrayerTimes(data: ScrapedPrayerTimes): Promise<void> {
  validatePrayerTimes(data)
  if (process.env.SCRAPE_DRY_RUN === '1') {
    console.log('SCRAPE_RESULT ' + JSON.stringify(data))
    return
  }

  const supabase = getSupabase()

  // Find masjid by name
  const { data: masjid, error: masjidErr } = await supabase
    .from('masjids')
    .select('id')
    .eq('name', data.masjidName)
    .single()

  if (masjidErr || !masjid) {
    const msg = `Masjid not found in DB: ${masjidErr?.message ?? 'no row returned'}`
    logger.error(data.masjidName, msg)
    throw new Error(msg)
  }

  const source = catalog.find(entry=>entry.name===data.masjidName)
  const withheld = source?.fridayConflict || source?.friday==='First adhan'
  const { error } = await supabase.from('prayer_times').upsert(
    {
      masjid_id:  masjid.id,
      date:       data.date,
      fajr:       data.fajr,
      dhuhr:      data.dhuhr,
      asr:        data.asr,
      maghrib:    data.maghrib,
      isha:       data.isha,
      // Omit unavailable Friday data so a widget outage cannot erase this day's
      // verified services on conflict. A new publication replaces the entire set.
      ...(withheld ? {jummah1:null,jummah2:null,jummah3:null} : data.jummah1 ? {
        jummah1: data.jummah1,
        jummah2: data.jummah2,
        jummah3: data.jummah3,
      } : {}),
      scraped_at: new Date().toISOString(),
      source_url: data.sourceUrl ?? null,
    },
    { onConflict: 'masjid_id,date' }
  )

  if (error) {
    logger.error(data.masjidName, `DB upsert failed: ${error.message}`)
    throw error
  }
}

export async function logScrape(
  masjidName: string,
  success: boolean,
  durationMs: number,
  error?: string
): Promise<void> {
  if (process.env.SCRAPE_DRY_RUN === '1') return
  try {
    const supabase = getSupabase()
    const { data: masjid } = await supabase
      .from('masjids')
      .select('id')
      .eq('name', masjidName)
      .maybeSingle()

    await supabase.from('scrape_logs').insert({
      masjid_id:   masjid?.id ?? null,
      success,
      duration_ms: durationMs,
      error:       error ?? null,
    })
  } catch {
    // Non-critical
  }
}

export function todayDate(): string {
  return dallasDate()
}
