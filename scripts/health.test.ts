import { test } from 'node:test'
import assert from 'node:assert/strict'
import { missingRefresh } from './missing-refresh'
import { roster, expirations, inspectSchedules, warningTier } from './health'

const date='2026-12-26'
function fixture(){
  return roster.map(s=>{
    const id=String(s.id)
    const only=s.adapter==='friday-only'
    return {name:s.name, id, website_url:s.url, city:s.city,active:true,created_at:date,friday_only:only,
      prayer_times:{id,masjid_id:id,date,friday_date:date,source_url:s.url,scraped_at:date,
        fajr:only?null:'6:00 AM',dhuhr:only?null:'1:00 PM',asr:only?null:'4:00 PM',maghrib:only?null:'5:30 PM',
        isha:only?null:'7:15 PM',jummah1:s.fridayConflict||s.friday==='First adhan'?null:'1:30 PM',jummah2:null,jummah3:null}}
  })
}
test('detect a missing, duplicated or swapped source even if counts are unchanged',()=>{
  const rows=fixture(),daily=rows.filter(s=>!s.friday_only), friday=rows.filter(s=>s.friday_only)
  assert.deepEqual([daily.length,friday.length],[58,5])
  assert.deepEqual(inspectSchedules(daily,friday,date).errors,[])
  assert.ok(inspectSchedules(daily,[],date).errors.length===5)
  daily[0]=daily[1]
  assert.ok(inspectSchedules(daily,friday,date).errors.length>=2)
})
test('flag old Friday, inverted time, jump, sunset and stale row',()=>{
  const rows=fixture(),daily=rows.filter(s=>!s.friday_only), friday=rows.filter(s=>s.friday_only)
  daily[0].prayer_times.friday_date='2026-12-25'
  daily[1].prayer_times.asr='4:00 AM'
  daily[2].prayer_times.date='2026-12-25'
  const r=inspectSchedules(daily,friday,date,[{...daily[3].prayer_times,fajr:'5:30 AM'}],1070)
  assert.equal(r.errors.length,3)
  assert.ok(r.warnings.some(w=>w.includes('5:30 AM to 6:00 AM')))
  assert.ok(r.warnings.some(w=>w.includes('sunset')))
})
test('expiration windows cross the year boundary and alert before invalid data',()=>{
  for(const [day,msg] of [['12-27','14 days'],['01-03','7 days'],['01-09','1 day'],['01-10','last day'],['01-11','expired']]){
    assert.ok(expirations((day.startsWith('12')?'2026-':'2027-')+day).some(e=>e.startsWith('Zia')&&e.includes(msg)))
  }
  assert.deepEqual([49,50,76,90].map(warningTier),[undefined,50,75,90])
})

test('recovery selects only stale or absent times and refuses an ambiguous response',()=>{
  const rows=fixture(),daily=rows.filter(s=>!s.friday_only),friday=rows.filter(s=>s.friday_only)
  assert.deepEqual(missingRefresh(daily,friday,date),[])
  const rowlett=daily.find(r=>r.id==='100')!
  rowlett.prayer_times.date='2026-12-25'
  const keller=daily.find(r=>r.id==='0')!
  const absent=daily.map(row=>row===keller?{...row,prayer_times:null}:row)
  assert.deepEqual(missingRefresh(absent,friday,date).sort(),['DFW0','ICR'])
  assert.throws(()=>missingRefresh(absent,[],date))
  assert.throws(()=>missingRefresh([...daily,rowlett],friday,date))
  rowlett.prayer_times.masjid_id=keller.id
  assert.throws(()=>missingRefresh(daily,friday,date))
})

import { recoverSchedules } from './recover-schedules'
import { refreshCutoff } from '../lib/dallas-date'

test('one Dallas cutoff for monitor, reader and recovery including DST and Friday',()=>{
  for(const [at,want] of [
    ['2026-03-08T09:11Z','2026-03-08T06:12Z'],
    ['2026-03-08T09:12Z','2026-03-08T08:12Z'],
    ['2026-11-01T10:12Z','2026-11-01T09:12Z'],
    ['2026-12-25T14:40Z','2026-12-25T13:40Z'],
    ['2026-12-25T17:10Z','2026-12-25T16:10Z'],
    ['2026-12-25T02:15Z','2026-12-25T01:15Z']
  ]) assert.equal(+refreshCutoff(new Date(at)),Date.parse(want))
})

test('repair only overdue sources, verify readback and refuse ambiguous data',async()=>{
  const now=()=>new Date(date+'T12:00:00Z')
  const rows=fixture()
  for(const r of rows)r.prayer_times.scraped_at=now().toISOString()
  const read=async()=>rows
  const noWrite=async()=>{throw Error('Unexpected write')}
  assert.deepEqual(await recoverSchedules(read,noWrite,now),{ok:true,requested:0,remaining:0})
  const row=rows.find(r=>r.id==='100')!
  row.prayer_times.scraped_at=date+'T06:40:00Z'
  assert.deepEqual(await recoverSchedules(read,async keys=>{assert.deepEqual(keys,['ICR'])},now),
    {ok:false,requested:1,remaining:1})
  assert.equal((await recoverSchedules(read,async()=>{row.prayer_times.scraped_at=now().toISOString()},now)).ok,true)
  await assert.rejects(recoverSchedules(async()=>rows.slice(1),noWrite,now),/deployment/)
  await assert.rejects(recoverSchedules(async()=>{throw Error('No connection')},noWrite,now),/connection/)
  const allMissing=rows.map(r=>({...r,prayer_times:null}))
  const full=await recoverSchedules(async()=>allMissing,async keys=>{assert.equal(new Set(keys).size,roster.length)},now)
  assert.equal(full.remaining,roster.length)
})
