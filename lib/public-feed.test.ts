import { offlineSchedules } from './offline-schedules'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { roster } from '../scripts/health'
import { dallasDate } from './dallas-date'
import { makeFeed, decodeFeed, exportEvents, publicEvents, publicSchedules } from './public-feed'
import { feedReader, feedURL, maxBytes, readAsset, sharedRead } from './feed-reader'

const now = new Date('2026-12-27T16:00:00Z')
const host = 'https://iqamatime-data.example.workers.dev'
const adhan = {fajr:'5:30 AM',dhuhr:'12:30 PM',asr:'3:30 PM',maghrib:'5:25 PM',isha:'7:00 PM'}
function fixtures(clock = now) {
  const date = dallasDate(clock)
  return roster.map(s => {
    const id = randomUUID()
    const only = s.adapter === 'friday-only'
    const hidden = s.fridayConflict || s.friday === 'First adhan'
    return {
      id,name:s.name,city:s.city,website_url:'javascript:bad',created_at:clock.toISOString(),active:true,
      friday_only:only,private_field:'secret',prayer_times:{
        id:randomUUID(),masjid_id:id,date,friday_date:date,source_url:'https://test.invalid/?key=secret',
        scraped_at:clock.toISOString(),fajr:only?null:'6:00 AM',dhuhr:only?null:'1:00 PM',
        asr:only?null:'4:00 PM',maghrib:only?null:'5:30 PM',isha:only?null:'7:15 PM',
        jummah1:hidden?null:'1:30 PM',jummah2:null,jummah3:null,token:'secret',
      },
    }
  })
}
const event = {
  id:randomUUID(),title:'Class',source_name:'Community',event_date:null,event_time:null,
  source_url:'https://example.com/event',location:null,speakers:null,image_url:null,
  description:null,scraped_at:now.toISOString(),masjids:{name:'Masjid',token:'secret'},session:'secret',
}

test('one public snapshot contains only approved fields and reviewed masjid links',()=>{
  const feed = makeFeed(fixtures(),[event],adhan,now)
  assert.equal(feed.schedules.length,roster.length)
  const text = JSON.stringify(feed)
  assert.doesNotMatch(text,/secret|javascript:|session|private_field/)
  assert.deepEqual(decodeFeed(JSON.parse(text),now),feed)
  assert.throws(()=>publicEvents([{...event,source_url:'javascript:bad'}],now))
  assert.throws(()=>publicEvents([{...event,image_url:'https://user:pass@example.org'}],now))
  assert.throws(()=>publicEvents([{...event,source_url:'https://example.org/?access_token=secret'}],now))
})

test('reject malformed rosters, stale rows and invalid time sequences',()=>{
  const rows = fixtures()
  assert.throws(()=>publicSchedules(rows.slice(1),now))
  assert.throws(()=>publicSchedules([rows[0],...rows.slice(0,-1)],now))
  for (const bad of [{date:'2026-12-26'},{masjid_id:randomUUID()},{asr:'1:00 AM'},
    {scraped_at:'2026-12-27T06:45:00Z'},{scraped_at:'2026-12-28T06:00:00Z'},
    {friday_date:'2026-12-25'},{scraped_at:'invalid'}]) {
    const changed = fixtures()
    Object.assign(changed[0].prayer_times,bad)
    assert.throws(()=>publicSchedules(changed,now))
  }
})

test('Dallas midnight, DST, and Friday refresh boundaries',()=>{
  for (const time of ['2026-12-28T05:59:00Z','2026-07-01T04:59:00Z','2026-03-08T08:59:00Z','2026-11-01T07:59:00Z']) {
    const d = new Date(time)
    const feed = makeFeed(fixtures(d),null,null,d)
    const later = new Date(+d+61000)
    if (dallasDate(d) !== dallasDate(later)) assert.throws(()=>decodeFeed(feed,later))
    else assert.equal(decodeFeed(feed,later).date,dallasDate(d))
  }
  const friday = new Date('2026-12-25T14:30:00Z')
  const feed = makeFeed(fixtures(friday),null,null,friday)
  assert.throws(()=>decodeFeed(feed,new Date('2026-12-25T17:11:00Z')))
  assert.throws(()=>decodeFeed({...feed,version:2},friday))
})

test('only the dedicated HTTPS endpoint is eligible, with no redirects or credentials',async t=>{
  assert.equal(feedURL(host),host+'/v1/dfw.json')
  for (const value of ['http://localhost',host+'.example.com',host+'/',host+'@example.com','https://127.0.0.1']) {
    assert.throws(()=>feedURL(value))
  }
  const stub = t.mock.method(globalThis,'fetch',async (_url:string, init:RequestInit) => {
    assert.equal(init.redirect,'error')
    assert.equal(init.credentials,'omit')
    return Response.json({value:'x'.repeat(maxBytes)})
  })
  await assert.rejects(readAsset(host),/size/)
  stub.mock.mockImplementation(async()=>new Response('<html>'))
  await assert.rejects(readAsset(host))
})

test('outages, malformed JSON and disabled rollout fall back, concurrent reads coalesce',async()=>{
  let requests = 0
  const disabled = feedReader(undefined,async()=>{requests++;return ''})
  assert.equal(await disabled(),null)
  assert.equal(requests,0)
  for (const read of [async()=>'{',async()=>{throw Error('offline')},async()=>JSON.stringify({date:'yesterday'})]) {
    assert.equal(await feedReader(host,read)(),null)
  }
  const load = sharedRead(async()=>++requests)
  assert.deepEqual(await Promise.all(Array.from({length:50},load)),Array(50).fill(1))
  const get = feedReader(host,async()=> {
    const clock = new Date()
    return JSON.stringify(makeFeed(fixtures(clock),[],adhan,clock))
  })
  assert.equal((await get())?.schedules.length,roster.length)
})

test('offline copy excludes private fields, yesterday and Friday times on other days',()=>{
  const rows = fixtures()
  const saved = offlineSchedules(rows,now)
  assert.equal(saved.length,roster.filter(s=>s.adapter!=='friday-only').length)
  assert.doesNotMatch(JSON.stringify(saved),/secret|1:30 PM|https:|javascript:/)
  assert.deepEqual(offlineSchedules(rows,new Date(+now+86400000)),[])
  const friday = new Date('2026-12-25T16:00:00Z')
  assert.match(JSON.stringify(offlineSchedules(fixtures(friday),friday)),/1:30 PM/)
})

test('a phone link cannot block the rest of the community feed',()=>{
  const invalid = {...event,source_url:'tel:123'}
  assert.deepEqual(exportEvents([invalid,event],now),publicEvents([event],now))
  assert.throws(()=>exportEvents([invalid],now))
})

test('50 concurrent dashboard requests share one adhan fallback when the CDN is off', async t=>{
  const saved=process.env.IQAMA_FEED_ORIGIN
  delete process.env.IQAMA_FEED_ORIGIN
  t.after(()=>{if(saved!==undefined)process.env.IQAMA_FEED_ORIGIN=saved})
  let count=0
  t.mock.method(globalThis,'fetch',async (input:RequestInfo | URL)=>{
    if(String(input).includes('api.aladhan.com')) count++
    return new Response(null,{status:400})
  })
  const {dashboardData}=await import('./public-data')
  const replies=await Promise.all(Array.from({length:50},()=>dashboardData()))
  assert.equal(replies.length,50)
  assert.equal(count,1)
})
