import { createClient } from '@supabase/supabase-js'
import { previousDate } from './dallas-date'
import { withSchedule } from './masjid-schedules'
import type { FeedEvent } from './updates/feed'

// Anonymous reads only. No request cookies, user session or service key in this path.
function publicDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)) {
    throw Error('Public data connection unavailable')
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

export async function readSchedules(date: string) {
  const db = publicDatabase()
  let from = date
  for (let i = 0; i < 6; i++) from = previousDate(from)
  const signal = AbortSignal.timeout(6000)
  const [places, times] = await Promise.all([
    db.from('masjids').select('id,name,city,website_url,active,created_at')
      .eq('active',true).order('name').abortSignal(signal),
    db.from('prayer_times').select('id,masjid_id,date,fajr,dhuhr,asr,maghrib,isha,jummah1,jummah2,jummah3,scraped_at,source_url')
      .gte('date',from).lte('date',date).abortSignal(signal),
  ])
  if (places.error || times.error || !places.data.length) throw Error('Schedule read failed')
  return places.data.map(m => withSchedule(m, times.data, date))
}

export async function readEvents(date: string): Promise<FeedEvent[]> {
  const result = await publicDatabase().from('community_events')
    .select('id,title,event_date,event_time,location,speakers,description,image_url,source_url,source_name,scraped_at,masjids(name)')
    .eq('active',true).or(`event_date.is.null,event_date.gte.${date}`)
    .order('event_date',{ascending:true,nullsFirst:false}).order('scraped_at',{ascending:false})
    .order('id').limit(250).abortSignal(AbortSignal.timeout(6000))
  if (result.error) throw Error('Event read failed')
  return result.data as unknown as FeedEvent[]
}
