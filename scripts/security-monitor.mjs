import { pathToFileURL } from 'node:url'

export function alerts(report) {
  const { database_bytes, registrations, failed, blocked } = report ?? {}
  if (![database_bytes, registrations, failed, blocked].every(n => Number.isSafeInteger(n) && n >= 0)
    || database_bytes === 0) throw Error('Missing or invalid security counters')
  const issues = []
  if (database_bytes >= 375000000) issues.push('Database size reached 75% of the 500 MB free allowance')
  if (registrations >= 30) issues.push('Elevated signup volume')
  if (failed >= 30) issues.push('Elevated failed PIN volume')
  if (blocked >= 10) issues.push('Repeated account throttling')
  return issues
}

async function check() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (url !== 'https://hcxsqpbtdbvwtwduxklb.supabase.co' || !key) throw Error('Check monitoring configuration')
  const headers = { apikey:key, 'Content-Type':'application/json' }
  if (!key.startsWith('sb_secret_')) headers.Authorization = 'Bearer '+key
  const res = await fetch(url+'/rest/v1/rpc/iqama_security_totals',{
    method:'POST', headers, body:'{}', redirect:'error', signal:AbortSignal.timeout(12000),
  })
  if (!res.ok) throw Error('Security checks unavailable, HTTP '+res.status)
  const issues = alerts(await res.json())
  for (const issue of issues) console.error('::error::'+issue)
  if (issues.length) process.exitCode = 1
  else console.log('Account traffic and database size within thresholds')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  check().catch(() => { console.error('::error::Could not verify security counters'); process.exitCode = 1 })
}
