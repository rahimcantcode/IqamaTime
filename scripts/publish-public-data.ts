import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { dallasDate } from '../lib/dallas-date'
import { feedURL, maxBytes, readAsset } from '../lib/feed-reader'
import { readEvents, readSchedules } from '../lib/public-origin'
import { decodeFeed, makeFeed, publicEvents } from '../lib/public-feed'
import { fetchAdhanTimes } from '../lib/adhan-times'

const origin = process.env.IQAMA_FEED_ORIGIN ?? ''
const file = 'build/public-feed/v1/dfw.json'

async function retry<T>(run:()=>Promise<T>) {
  for (const ms of [0,3000,10000]) {
    if (ms) await wait(ms)
    try { return await run() } catch { /* Never log remote bodies or credentials. */ }
  }
  throw Error('Operation failed after three attempts')
}

async function build() {
  const date = dallasDate()
  const [rows,events,adhan] = await Promise.all([
    readSchedules(date),
    readEvents(date).then(data => publicEvents(data,new Date())).catch(() => null),
    fetchAdhanTimes(),
  ])
  const now = new Date()
  if (date !== dallasDate(now)) throw Error('Calendar changed during export')
  const feed = makeFeed(rows,events,adhan,now)
  if (!feed.adhan) console.warn('::warning::Regional adhan unavailable. Web fallback enabled.')
  if (!events) console.warn('::warning::Event export unavailable. Web fallback enabled.')
  const body = JSON.stringify(feed)
  if (Buffer.byteLength(body) > maxBytes) throw Error('Public feed exceeds budget')
  decodeFeed(JSON.parse(body),now)
  console.log(date,rows.length,'schedules,',events?.length ?? 0,'events,',Buffer.byteLength(body),'bytes')
  return body
}

async function run() {
  const mode = process.argv[2]
  if (mode !== 'dry-run') feedURL(origin)
  if (mode === 'verify') {
    const expected = readFileSync(file,'utf8')
    await retry(async () => {
      const remote = await readAsset(origin,8000)
      if (remote !== expected) throw Error('Remote content differs')
      decodeFeed(JSON.parse(remote),new Date())
    })
    console.log('Verified public bytes, Dallas date and source freshness.')
    return
  }
  if (mode !== 'prepare' && mode !== 'dry-run') throw Error('Unknown export mode')
  const body = await retry(build)
  if (mode === 'dry-run') return
  const current = await readAsset(origin,8000).catch(() => null)
  const changed = body !== current
  if (current) {
    const prior = JSON.parse(current)
    const candidate = JSON.parse(body)
    if (prior.date > candidate.date) throw Error('Refusing date regression')
    if (prior.date === candidate.date && Array.isArray(prior.schedules)) {
      const older = candidate.schedules.some((row:typeof candidate.schedules[number]) => {
        const previous = prior.schedules.find((item:{id:string})=>item.id===row.id)
        return Date.parse(previous?.prayer_times?.scraped_at) > Date.parse(row.prayer_times.scraped_at)
      })
      if (older) throw Error('Refusing schedule regression')
    }
  }
  mkdirSync('build/public-feed/v1',{recursive:true})
  writeFileSync(file,body)
  writeFileSync('build/public-feed/_headers','/v1/*\n  Access-Control-Allow-Origin: *\n  X-Content-Type-Options: nosniff\n  Cache-Control: public, max-age=0, must-revalidate\n')
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT,'changed='+changed+'\n')
  console.log(changed ? 'Ready to publish' : 'Public feed unchanged')
}
run().catch(() => {
  console.error('::error::Public data '+(process.argv[2] === 'verify' ? 'verification' : 'preparation')+' failed. Check source freshness, configuration and delivery.')
  process.exitCode = 1
})
