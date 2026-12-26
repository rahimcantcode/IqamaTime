import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distanceMiles, nearestMasjids, locateZip, readyForNearbyOffer } from './nearby'
import { mergeTimes, nextFriday, upcomingFridayService } from './friday'
import type { PrayerTimes, MasjidWithPrayers } from '../types'

const today = '2026-12-25'
const row = { date:today, masjid_id:'a', fajr:'6:15 AM', dhuhr:'1:00 PM', asr:'3:30 PM', maghrib:'5:33 PM', isha:'7:30 PM' } as PrayerTimes
const item = (id:string) => ({ id, active:true, name:id, prayer_times:row }) as MasjidWithPrayers

test('distance order is stable, capped at ten and excludes missing or stale schedules', () => {
  const points: Record<string,number[]> = {}
  const data = Array.from({length:14},(_,i) => {
    points[i]=[32+i/100,-97]
    return item(String(i))
  })
  data[0].active=false
  data[1].prayer_times=null
  data[2].prayer_times={...row,date:'2026-12-24'}
  const origin={latitude:32,longitude:-97}
  assert.equal(distanceMiles(origin,origin),0)
  assert.deepEqual(nearestMasjids([...data.reverse(),item('no coords')],origin,today,points),
    ['3','4','5','6','7','8','9','10','11','12'])
  assert.throws(()=>nearestMasjids(data,{latitude:40,longitude:-87},today,points),/Dallas/)
  assert.throws(()=>nearestMasjids([],origin,today,points),/current/)
  assert.throws(()=>nearestMasjids(data,{latitude:NaN,longitude:-97},today,points),/Invalid/)
})

test('invalid ZIP never triggers an outbound lookup',async () => {
  await assert.rejects(locateZip('7512a'),/five-digit/)
})

test('Friday services survive missing weekday rows, expire on Saturday and never cross locations', () => {
  const prior={...row, date:'2026-12-23',jummah1:'12:45 PM',jummah2:'1:45 PM',jummah3:'2:30 PM'}
  assert.equal(nextFriday('2026-12-26'),'2027-01-01')
  assert.equal(mergeTimes([row,prior],'a',today)?.jummah3,'2:30 PM')
  assert.equal(mergeTimes([row,{...prior,masjid_id:'b'}],'a',today)?.jummah1,null)
  assert.equal(mergeTimes([{...prior,date:today}],'a','2026-12-26')?.jummah1,null)
  assert.equal(mergeTimes([prior],'a',today),null)
  const updated=mergeTimes([prior,{...row,jummah1:'1:00 PM'}],'a',today)
  assert.equal(updated?.jummah1,'1:00 PM')
  assert.equal(updated?.jummah2,null)
})

test('Friday countdown follows the earliest remaining service across the selected masjids',()=>{
  const rows = [
    {prayer_times:{...row, jummah1:'12:15 PM',jummah2:'1:45 PM'}},
    {prayer_times:{...row, jummah1:'12:00 PM',jummah2:'1:10 PM',jummah3:'2:30 PM'}},
    {prayer_times:{...row, date:'2026-12-24',jummah1:'1:05 PM'}}
  ]
  assert.equal(upcomingFridayService(rows,new Date('2026-12-25T19:00:00Z')),'1:10 PM')
  assert.equal(upcomingFridayService(rows,new Date('2026-12-25T20:00:00Z')),'2:30 PM')
  assert.equal(upcomingFridayService(rows,new Date('2026-12-25T21:00:00Z')),null)
})

test('conflicting announcements and adhan are excluded from the next service countdown',()=>{
  const times={...row,jummah1:'1:30 PM'}
  const now=new Date('2026-12-25T18:30:00Z')
  assert.equal(upcomingFridayService([{prayer_times:times,friday_kind:'Adhan'},{prayer_times:times,friday_conflict:true}],now),null)
  assert.equal(upcomingFridayService([{prayer_times:times,friday_kind:'Salah'}],now),'1:30 PM')
})
test('Friday-only sources stay outside daily nearby selection even if a fixture supplies daily times',()=>{
  const m={...item('f'),friday_only:true}
  assert.throws(()=>nearestMasjids([m],{latitude:32,longitude:-97},today,{f:[32,-97]}),/current/)
})
test('the automatic nearby offer waits for every mapped daily source to be current',()=>{
  const data=Array.from({length:11},(_,i)=>item(String(i)))
  const points=Object.fromEntries(data.map(m=>[m.name,[32,-97]]))
  assert.equal(readyForNearbyOffer(data,today,points),true)
  assert.equal(readyForNearbyOffer(data.slice(1),today,points),false)
  assert.equal(readyForNearbyOffer(data,'2026-12-26',points),false)
})

import { withSchedule } from './masjid-schedules'
import { getNextPrayerIndex } from './prayer-utils'

test('first adhan, a prior observation and Dhuhr cannot fill an unconfirmed Friday countdown',()=>{
  const times={...row,jummah1:'1:30 PM'}
  const now=new Date('2026-12-25T18:30:00Z')
  const adhan = withSchedule({...item('a'),name:'Zia Ul-Quran Masjid'}, [times], today)
  assert.equal(adhan.friday_kind,'First adhan')
  assert.equal(upcomingFridayService([adhan,{prayer_times:{...times,friday_date:'2026-12-24'}}],now),null)
  assert.equal(getNextPrayerIndex({...row,jummah:null},true,now),2)
  const conflict=withSchedule({...item('a'), name:'Islamic Association of The Colony'},[times],today)
  assert.equal(conflict.prayer_times?.jummah1,null)
  assert.equal(conflict.prayer_times?.dhuhr,'1:00 PM')
})
