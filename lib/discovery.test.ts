import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mapPoint, discoveryRows } from './discovery'
import type { MasjidWithPrayers, PrayerTimes } from '../types'

const now = new Date('2026-12-25T19:00:00Z')
const date = '2026-12-25'
const times = {date, fajr:'6:10 AM', asr:'3:15 PM', friday_date:date, jummah1:'12:45 PM', jummah2:'1:45 PM'} as PrayerTimes
const row = {active:true, name:'EPIC Masjid', prayer_times:times} as MasjidWithPrayers

test('only known DFW locations get pins, missing points remain searchable', () => {
  assert.deepEqual(mapPoint(row.name), [33.011584, -96.646024])
  const [unknown] = discoveryRows([{...row,name:'Unknown'}], 'asr', now)
  assert.equal(unknown.point,null)
  assert.equal(unknown.time,'3:15 PM')
  assert.equal(discoveryRows([{...row,active:false}], 'asr', now).length,0)
})

test('past, missing and previous-day iqamas never appear as upcoming', () => {
  assert.equal(discoveryRows([row],'fajr',now)[0].time,'Past')
  assert.equal(discoveryRows([row],'isha',now)[0].time,'Verify')
  const stale = {...row,prayer_times:{...times,date:'2026-12-24'}}
  assert.equal(discoveryRows([stale],'asr',now)[0].time,'Verify')
})

test('Friday uses next confirmed service and avoids pins for alternate venues', () => {
  const friday = (item: MasjidWithPrayers) => discoveryRows([item],'jummah',now)[0]
  assert.equal(friday(row).time,'1:45 PM')
  assert.equal(friday({...row,friday_conflict:true}).time,'Verify')
  assert.equal(friday({...row,friday_venue:'Alternate location'}).point,null)
  assert.equal(friday({...row,prayer_times:{...times,friday_date:'2026-12-24'}}).time,'Verify')
})
