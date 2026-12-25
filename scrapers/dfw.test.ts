import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDFW } from './dfw-parser'
import { posterTimes } from './poster-times'
import { activePeriod } from './qalam'
import catalog from '../data/dfw.json'
import coordinates from '../data/dfw-coordinates.json'

const date='2026-12-25'
const mohid='Daily Prayer Jummah/Other Prayer Iqama Athan Fajr 06:30 AM 06:15 AM Dhuhr 01:00 PM 12:28 PM Asr 03:45 PM 03:09 PM Maghrib 05:38 PM 05:28 PM Isha 07:30 PM 06:41 PM Friday Khutba 1 01:00 PM Friday Iqama 1 01:25 PM Friday Khutba 2 02:15 PM Friday Iqama 2 02:45 PM Eid-ul-Fitr 09:00 AM'
test('MOHID takes iqama before athan in DOM order, excludes Eid and pairs each khutbah with one salah',()=>{
  const t=parseDFW(3,mohid,date)
  assert.deepEqual([t.fajr,t.asr,t.jummah1,t.jummah2,t.jummah3],['6:30 AM','3:45 PM','1:25 PM','2:45 PM',null])
  assert.throws(()=>parseDFW(3,mohid.replace('Iqama Athan','Athan Iqama'),date))
  assert.throws(()=>parseDFW(3,mohid.replace('05:38 PM','06:45 PM'),date,1048))
})
test('relative iqamah requires the source offset and the appropriate base',()=>{
  const text='Salah Athan Iqamah Fajr 06:16 AM 30 minutes after the Athan Sunrise 07:29 AM Dhuhr 12:30 PM 1:00 PM Asr 03:11 PM 20 minutes after the Athan Maghrib 05:29 PM 10 minutes after the Athan Isha 06:42 PM 7:30 PM Jummah (Friday) 1:30 PM 2:00 PM'
  const t=parseDFW(17,text,date)
  assert.deepEqual([t.fajr,t.asr,t.maghrib,t.jummah1],['6:46 AM','3:31 PM','5:39 PM','2:00 PM'])
  const offset=mohid.replace('05:38 PM 05:28 PM','SUNSET + 5 mins')
  assert.equal(parseDFW(6,offset,date,1048).maghrib,'5:33 PM')
  assert.throws(()=>parseDFW(6,offset,date),/missing maghrib/)
})
test('Grand Prairie never treats Friday Asr as a service',()=>{
  const block='December 2026 Fri 25 Today 6:30 AM 6:15 AM 1:30 PM Jumuʿah 3:30 PM 3:10 PM 5:40 PM 5:28 PM 7:30 PM 6:41 PM Bold: the iqamah time. friday-home Jumu‘ah 1:30 PM'
  const t=parseDFW(74,block,date)
  assert.deepEqual([t.asr,t.jummah1,t.jummah2],['3:30 PM','1:30 PM',null])
  assert.throws(()=>parseDFW(74,block,'2026-12-26'))
})
test('Southlake separates three Friday services and rejects a dated prior day',()=>{
  const body='Prayer Timings Friday, Dec 25, 2026 Fajr Starts 6:16 AM Iqamah 6:30 AM Dhuhr Starts 12:29 PM Iqamah 1:45 PM Asr Starts 3:51 PM Iqamah 4:15 PM Maghrib Starts 5:29 PM Iqamah 5:34 PM Isha Starts 6:41 PM Iqamah 7:30 PM Jumu’ah 1 Khutbah 12:25 PM Salah 12:45 PM Jumu’ah 2 Khutbah 1:25 PM Salah 1:40 PM Jumu’ah 3 Khutbah 2:15 PM Salah 2:30 PM'
  const t=parseDFW(1,body,date)
  assert.deepEqual([t.jummah1,t.jummah2,t.jummah3],['12:45 PM','1:40 PM','2:30 PM'])
  const afterFajr=parseDFW(1,body.replace('1 Khutbah','1 , NEXT PRAYER Khutbah'),date)
  assert.deepEqual([afterFajr.jummah1,afterFajr.jummah2,afterFajr.jummah3],['12:45 PM','1:40 PM','2:30 PM'])
  assert.throws(()=>parseDFW(1,body,'2026-12-26'),/Source shows/)
})
test('date ranges roll over at Dallas New Year',()=>{
  assert.equal(activePeriod(date,[[12,15],[1,1]]),0)
  assert.equal(activePeriod('2027-01-01',[[12,15],[1,1]]),1)
})
test('source IDs and names are unique and location records stay in DFW',()=>{
  assert.equal(new Set(catalog.map(s=>s.name)).size,catalog.length)
  assert.equal(new Set(catalog.map(s=>s.id)).size,catalog.length)
  for(const s of catalog)assert.equal(new URL(s.url).protocol,'https:')
  for(const [name,[lat,lng]] of Object.entries(coordinates)) {
    assert.ok(catalog.some(s=>s.name===name))
    assert.ok(lat>32 && lat<34 && lng>-98 && lng<-96)
  }
})

test('Friday can replace Dhuhr only with a published service and only for a known layout',()=>{
  const block='Fajr ADHĀN 6:15 AM IQĀMAH 6:30 AM Jumuʿah ADHĀN 12:29 PM KHUṬBAH 12:45 PM & 1:30 PM Asr ADHĀN 3:11 PM IQĀMAH 4:00 PM Maghrib ADHĀN 5:28 PM IQĀMAH 5:33 PM Isha ADHĀN 6:42 PM IQĀMAH 7:45 PM JUMUAH First service 12:45 PM Second service 1:30 PM'
  const t=parseDFW(10,block,date)
  assert.deepEqual([t.dhuhr,t.jummah1,t.jummah2],[null,'12:45 PM','1:30 PM'])
  assert.throws(()=>parseDFW(10,block,'2026-12-26'))
  assert.throws(()=>parseDFW(10,block.split('JUMUAH')[0],date))
})
test('The Colony resolves the posted offset against its own adhan',()=>{
  const text='PRAYER ATHAN IQAMA Fajr NEXT 06:15 am 06:45 am Dhuhr 12:28 pm 01:45 pm Asr 03:09 pm 04:00 pm Maghrib 05:27 pm +5 min Isha 06:40 pm 07:30 pm Friday prayers Jumu’ah 01:45 pm'
  const t=parseDFW(30,text,date)
  assert.deepEqual([t.fajr,t.maghrib,t.jummah1],['6:45 AM','5:32 PM','1:45 PM'])
  assert.throws(()=>parseDFW(30,text.replace('+5 min',''),date))
})

test('FaithfulTimes bilingual view has the same offset as the small widget',()=>{
  const full="December 25, 2026 Fajr الفجر ATHAN 6:15 AM IQAMA 6:45 AM Dhuhr الظهر ATHAN 12:28 PM IQAMA 1:45 PM Asr العصر ATHAN 3:09 PM IQAMA 4:00 PM Maghrib المغرب ATHAN 5:27 PM IQAMA +5 Isha العشاء ATHAN 6:40 PM IQAMA 7:30 PM Jumu'ah 1:45 PM"
  const t=parseDFW(30,full,date)
  assert.deepEqual([t.fajr,t.maghrib,t.jummah1],['6:45 AM','5:32 PM','1:45 PM'])
})
test('Coppell takes both iqamah times from the official MasjidApps table',()=>{
  const t=parseDFW(28,'Salah Adhan Iqamah Fajr 06:15 AM 06:45 AM Sunrise 07:29 AM Dhuhr 12:28 PM 02:00 PM Asr 03:10 PM 04:00 PM Maghrib 05:28 PM 05:33 PM Isha 06:41 PM 07:30 PM Jummah 01:15 PM 01:35 PM Khateeb Jummah 2 02:30 PM 02:50 PM', date)
  assert.deepEqual([t.asr,t.isha,t.jummah1,t.jummah2],['4:00 PM','7:30 PM','1:35 PM','2:50 PM'])
})

test('image schedules respect effective dates, offsets, and only one service for two calls',()=>{
  const t=posterTimes(15,date,1049)
  assert.deepEqual([t.fajr,t.asr,t.maghrib,t.jummah1,t.jummah2],['6:30 AM','4:30 PM','5:29 PM','1:30 PM',null])
  assert.equal(posterTimes(19,date,1050).maghrib,'5:40 PM')
  assert.throws(()=>posterTimes(15,'2027-01-11',1040))
  assert.throws(()=>posterTimes(19,'2027-10-31',1040))
  assert.throws(()=>posterTimes(19,date,undefined))
})
