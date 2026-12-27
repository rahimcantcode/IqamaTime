import { setTimeout as delay } from 'node:timers/promises'
import { dallasDate, dallasMinutes, freshObservation, previousDate, refreshCutoff } from '../lib/dallas-date.ts'
import { readFileSync } from 'node:fs'
const base = 'https://iqamatime-v2.vercel.app'
const expected = Object.keys(JSON.parse(readFileSync('data/dfw-coordinates.json')))
const fridayOnly = JSON.parse(readFileSync('data/dfw.json')).filter(s=>s.adapter==='friday-only').map(s=>s.name)
const today = () => dallasDate()
async function read(path) {
  const start = Date.now()
  const response = await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(12000)})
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
  const now = new Date()
  const date = dallasDate(now)
  const cutoff = refreshCutoff(now)
  if (feed.zone !== 'America/Chicago' || feed.version !== 1 || !Array.isArray(feed.schedules)) throw Error('Unexpected public feed format')
  if (dallasMinutes(now) < 60 && feed.date === previousDate(date)) {
    console.warn('::warning::Waiting for Dallas midnight refresh')
    return
  }
  if (feed.schedules.some(row => !freshObservation(row.prayer_times?.scraped_at,cutoff,now))) {
    throw Error('Public feed missed the latest Dallas refresh')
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
