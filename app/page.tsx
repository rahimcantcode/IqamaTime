import catalog from '@/data/dfw.json'
import { mergeTimes } from '@/lib/friday'
import { dallasDate, previousDate } from '@/lib/dallas-date'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { MasjidWithPrayers } from '@/types'
import { fetchAdhanTimes } from '@/lib/adhan-times'
import Dashboard from '@/components/dashboard'

async function getPrayerData(): Promise<MasjidWithPrayers[]> {
  // Never invent prayer times when live data is unavailable.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key || url === 'your-supabase-url') return []

  try {
    const supabase = await createServerSupabaseClient()
    const today    = dallasDate()

    const { data: masjids, error: masjidErr } = await supabase
      .from('masjids')
      .select('*')
      .eq('active', true)
      .order('name')

    if (masjidErr || !masjids?.length) return []

    // Include this Friday’s published services even on weekdays.
    let from = today
    for (let i = 0; i < 6; i++) from = previousDate(from)
    const { data: prayerTimes, error: ptErr } = await supabase
      .from('prayer_times')
      .select('*')
      .gte('date', from).lte('date', today)

    if (ptErr) return []

    return masjids.map((masjid) => ({
      ...masjid,
      friday_kind: catalog.find(m=>m.name===masjid.name)?.friday,
      friday_venue: catalog.find(m=>m.name===masjid.name)?.fridayVenue,
      prayer_times: mergeTimes(prayerTimes ?? [], masjid.id, today),
    }))
  } catch {
    return []
  }
}

export default async function HomePage() {
  const [data, adhanTimes] = await Promise.all([getPrayerData(), fetchAdhanTimes()])

  return <Dashboard data={data} adhanTimes={adhanTimes} />
}

// Read current prayer data on every page refresh.
export const dynamic = 'force-dynamic'
