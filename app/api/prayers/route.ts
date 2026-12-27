import { readSchedules } from '@/lib/public-origin'
import { sharedRead } from '@/lib/feed-reader'
import { dallasDate } from '@/lib/dallas-date'

export const dynamic = 'force-dynamic'

// Independent origin for maintenance and recovery. Do not route this through the CDN.
// Share duplicate public reads briefly, never across Dallas midnight.
const readOrigin = sharedRead(readSchedules, 10000)

export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'no-store' }
  try {
    const date = dallasDate()
    const rows = await readOrigin()
    if (date !== dallasDate()) throw Error('Date rollover')
    const friday = new URL(request.url).searchParams.get('schedule') === 'friday-only'
    return Response.json(rows.filter(row => row.friday_only === friday), {headers})
  } catch {
    return Response.json({error:'Prayer data temporarily unavailable'}, {status:503,headers})
  }
}
