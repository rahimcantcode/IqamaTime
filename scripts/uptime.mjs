import { setTimeout as delay } from 'node:timers/promises'
import { readFileSync } from 'node:fs'
const base = 'https://iqamatime-v2.vercel.app'
const expected = Object.keys(JSON.parse(readFileSync('data/dfw-coordinates.json')))
const fridayOnly = JSON.parse(readFileSync('data/dfw.json')).filter(s=>s.adapter==='friday-only').map(s=>s.name)
const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago'}).format(new Date())
async function read(path) {
  const start = Date.now()
  const response = await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(12000)})
  if (response.status===404 && path==='/api/health') {
    // During a manual rollout, still exercise the live DB. Never treat a 5xx as healthy.
    const rows=JSON.parse(await read('/api/prayers'))
    const grace=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:'America/Chicago'}).format(new Date())==='00'
    const friday=new Date(today()+'T12:00:00Z').getUTCDay()===5
    const names=new Set(rows.filter(r=>{
      const t=r.prayer_times
      return r.active && t?.date===today() && t.masjid_id===r.id && t.fajr && t.asr && t.maghrib && t.isha &&
        (t.dhuhr || (friday && t.jummah1 && t.friday_date===today()))
    }).map(r=>r.name))
    const missing=expected.filter(n=>!names.has(n))
    if(!rows.length || (!grace && missing.length)) throw Error('Missing current schedules: '+missing.join(', '))
    console.warn('::warning::Lightweight health route missing. Verified legacy prayer API directly.')
    return JSON.stringify({ok:true,date:today(),expected:expected.length,current:names.size})
  }
  if (!response.ok) throw Error(path+' HTTP '+response.status)
  const body = await response.text()
  const ms = Date.now()-start
  console.log(path, ms+'ms')
  if (ms>5000) throw Error(path+' exceeded 5s')
  return body
}
async function checkFeed() {
  const origin = process.env.IQAMA_FEED_ORIGIN
  if (!origin) return
  if (!/^https:\/\/iqamatime-data\.[a-z0-9-]+\.workers\.dev$/.test(origin)) throw Error('Invalid public feed configuration')
  const response = await fetch(origin+'/v1/dfw.json', {redirect:'error', signal:AbortSignal.timeout(10000)})
  if (!response.ok) throw Error('Static feed unavailable')
  if (!/^application\/json\b/i.test(response.headers.get('content-type') ?? '') ||
      response.headers.get('access-control-allow-origin') !== '*' ||
      response.headers.get('x-content-type-options') !== 'nosniff' ||
      !response.headers.get('cache-control')?.includes('must-revalidate')) throw Error('Unexpected public feed headers')
  const feed = await response.json()
  const date = today()
  const hour = new Intl.DateTimeFormat('en-GB',{timeZone:'America/Chicago',hour:'2-digit',hourCycle:'h23'}).format(new Date())
  if (feed.version !== 1 || !Array.isArray(feed.schedules)) throw Error('Unexpected public feed format')
  if (hour === '00' && feed.date !== date) {
    console.warn('::warning::Waiting for Dallas midnight refresh')
    return
  }
  const current = new Set(feed.schedules.filter(r=>r.prayer_times?.date===date && !r.friday_only).map(r=>r.name))
  const extra = new Set(feed.schedules.filter(r=>r.prayer_times?.date===date && r.friday_only===true).map(r=>r.name))
  if (feed.date !== date || feed.schedules.length !== expected.length + fridayOnly.length ||
      expected.some(name=>!current.has(name)) || fridayOnly.some(name=>!extra.has(name))) throw Error('Static schedule feed incomplete or stale')
  if (!feed.adhan || !feed.events) console.warn('::warning::Optional feed data missing, review origin fallback')
  console.log('Public feed verified for',date)
}
async function probe() {
  const [manifest, health] = await Promise.all([read('/manifest.json'), read('/api/health')])
  const status = JSON.parse(health)
  if (!/iqama/i.test(JSON.parse(manifest).name) || status.ok!==true || status.date!==today() ||
      status.expected!==expected.length) throw Error('Unexpected production response')
  await checkFeed()
  console.log(status.current,'of',status.expected,'daily schedules for',status.date)
}
try { await probe() }
catch (e) {
  console.warn('First probe failed:',e.message)
  await delay(30000)
  await probe()
  console.log('Recovered on second probe')
}
