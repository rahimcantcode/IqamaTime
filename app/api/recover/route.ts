import { readSchedules } from '@/lib/public-origin'
import { recoverSchedules } from '@/scripts/recover-schedules'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

async function repair(keys:string[]) {
  const { SCRAPERS } = await import('@/scrapers/prayer-jobs')
  const { runDFW } = await import('@/scrapers/dfw')
  // Keep Chromium jobs sequential with respect to the shared DFW browser.
  // Verify by reading back from the database even after individual failures.
  const jobs = SCRAPERS.filter(s=>keys.includes(s.name))
  const heavy = new Set(['VRIC','AIA','Frisco'])
  await Promise.allSettled(jobs.filter(j=>!heavy.has(j.name)).map(j=>j.fn()))
  for (const job of jobs.filter(j=>heavy.has(j.name))) {
    try { await job.fn() } catch { console.warn('Recovery source failed',job.name) }
  }
  await runDFW(keys.filter(key=>key.startsWith('DFW')))
}

let pending: ReturnType<typeof recoverSchedules> | undefined
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== 'Bearer '+secret) {
    return new Response(null,{status:401})
  }
  try {
    pending ??= recoverSchedules(readSchedules,repair).finally(()=>{ pending=undefined })
    const result = await pending
    console.info('Dallas schedule recovery',result)
    return Response.json(result,{status:result.ok?200:503})
  } catch {
    return Response.json({ok:false},{status:503})
  }
}
