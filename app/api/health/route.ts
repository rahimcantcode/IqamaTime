import { createServerSupabaseClient } from '@/lib/supabase-server'
import { dallasDate, dallasMinutes, refreshCutoff } from '@/lib/dallas-date'
import coordinates from '@/data/dfw-coordinates.json'

export const dynamic = 'force-dynamic'

// The frequent probe transfers no prayer rows, profile data or database errors.
export async function GET() {
  const now = new Date()
  const date = dallasDate(now)
  const expected = Object.keys(coordinates)
  let current = 0
  let reachable = false
  try {
    const db = await createServerSupabaseClient()
    const { count, error } = await db.from('prayer_times')
      .select('masjids!inner(name)', {head:true, count:'exact'})
      .gte('scraped_at',refreshCutoff(now).toISOString())
      .lte('scraped_at',new Date(+now+60000).toISOString())
      .eq('date',date).eq('masjids.active',true).in('masjids.name',expected)
      .not('fajr','is',null).not('asr','is',null).not('maghrib','is',null).not('isha','is',null)
    reachable = !error && count !== null
    current = count ?? 0
  } catch { /* Fail closed. */ }
  const ok = reachable && (current === expected.length || dallasMinutes(now) < 60)
  return Response.json({ok, date, current, expected:expected.length}, {
    status:ok ? 200 : 503, headers:{'Cache-Control':'no-store'}
  })
}
