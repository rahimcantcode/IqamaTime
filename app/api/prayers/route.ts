import { withSchedule } from '@/lib/masjid-schedules'
import { dallasDate, previousDate } from '@/lib/dallas-date'
import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key || url === 'your-supabase-url') {
    return NextResponse.json([])
  }

  try {
    const supabase = await createServerSupabaseClient()
    const today    = dallasDate()

    const { data: masjids, error: m } = await supabase
      .from('masjids')
      .select('*')
      .eq('active', true)
      .order('name')

    if (m) return NextResponse.json({ error: m.message }, { status: 500 })

    let from = today
    for (let i = 0; i < 6; i++) from = previousDate(from)
    const { data: prayerTimes, error: ptErr } = await supabase
      .from('prayer_times')
      .select('*')
      .gte('date', from).lte('date', today)

    if (ptErr) return NextResponse.json({ error: ptErr.message }, { status: 500 })

    const merged = (masjids ?? []).map(masjid => withSchedule(masjid, prayerTimes ?? [], today))

    const fridayOnly = new URL(request.url).searchParams.get('schedule') === 'friday-only'
    return NextResponse.json(merged.filter(row => row.friday_only === fridayOnly), {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
