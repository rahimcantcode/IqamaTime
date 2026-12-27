import { wylieCalendar, wylieHomepage } from './wylie-calendar'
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
test('Al Ansar reads the iqamah column and all three labeled Friday rows from its dated widget',()=>{
  const body='PRAYER TIMINGS Friday, Dec 25, 2026 Rajab 16, 1448 STARTS IQAMAH Fajr 6:14 AM 6:35 AM Sunrise 7:28 AM Dhuhr 12:27 PM 1:00 PM Asr 3:09 PM 3:50 PM Maghrib 5:27 PM 5:37 PM Isha 6:40 PM 7:30 PM Jumuah 1 12:45 PM Jumuah 2 1:45 PM Jumuah 3 2:30 PM'
  const t=parseDFW(59,body,date)
  assert.deepEqual([t.fajr,t.dhuhr,t.asr,t.maghrib,t.isha],['6:35 AM','1:00 PM','3:50 PM','5:37 PM','7:30 PM'])
  assert.deepEqual([t.jummah1,t.jummah2,t.jummah3],['12:45 PM','1:45 PM','2:30 PM'])
  assert.throws(()=>parseDFW(59,body,'2026-12-26'))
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

test('Wylie monthly uses the exact weekday, year and paired iqamah columns',()=>{
  const headings='Date|Day|Fajr Adhaan|Fajr Iqamah|Sunrise|Dhuhr Adhaan|Dhuhr Iqamah|Asr Adhaan|Asr Iqamah|Maghrib Adhaan|Maghrib Iqamah|Isha Adhaan|Isha Iqamah'
  const fields='25 Dec|Fri|06:14 AM|06:30 AM|07:27 AM|12:26 PM|01:00 PM|03:08 PM|04:00 PM|05:26 PM|05:36 PM|06:39 PM|07:30 PM'
  const table='<table><tr><th>'+headings.split('|').join('</th><th>')+'</th></tr><tr><td>'+fields.split('|').join('</td><td>')+'</td></tr></table>'
  const html='<select><option selected>2026</option></select>'+table
  const parsed=parseDFW(49,wylieCalendar(html+table,date),date,1046)
  assert.deepEqual([parsed.fajr,parsed.asr,parsed.maghrib,parsed.jummah1],['6:30 AM','4:00 PM','5:36 PM',null])
  assert.throws(()=>wylieCalendar(html.replace('2026','2025'),date))
  assert.throws(()=>wylieCalendar(html.replace('Fri','Sat'),date))
  assert.throws(()=>wylieCalendar(html+table.replace('04:00 PM','03:30 PM'),date))
  assert.throws(()=>wylieCalendar(html.replace('Asr Iqamah','Asr Adhaan'),date))
})

test('The Colony selects the dated widget service and skips the live clock',()=>{
  const t=parseDFW(30,"Islamic Association Of The Colony 5201 S Colony Blvd suite 535, The Colony, TX 75056, USA 36°F Clear sky December 25, 2026 ١٦ رجب ١٤٤٨ هـ 06:50:03 AM Jumu'ah in 6h 54min Fajr الفجر ATHAN 6:15 AM IQAMA 6:45 AM Dhuhr الظهر ATHAN 12:28 PM IQAMA 1:45 PM Asr العصر ATHAN 3:09 PM IQAMA 4:00 PM Maghrib المغرب ATHAN 5:27 PM IQAMA +5 Isha العشاء ATHAN 6:40 PM IQAMA 7:30 PM Sunrise 7:28 AM Jumu'ah 1:45 PM Powered by FaithfulTimes",date)
  assert.deepEqual([t.fajr,t.maghrib,t.jummah1],['6:45 AM','5:32 PM','1:45 PM'])
})

test('Wylie reads Friday from static markup without loading videos',()=>{
  const t=parseDFW(49,wylieHomepage("<div><span>Fajr</span><span>06:14</span><span>AM</span><span>06:30</span><span>AM</span><span>Dhuhr</span><span>12:26</span><span>PM</span><span>01:00</span><span>PM</span><span>Asr</span><span>03:08</span><span>PM</span><span>04:00</span><span>PM</span><span>Maghrib</span><span>05:26</span><span>PM</span><span>05:36</span><span>PM</span><span>Isha</span><span>06:39</span><span>PM</span><span>07:30</span><span>PM</span><span>Jumu'ah</span><span>01:15</span><span>PM</span><span>Iqamah</span><span>01:45</span><span>PM</span><span></span></div>"),date)
  assert.deepEqual([t.fajr,t.maghrib,t.jummah1],['6:30 AM','5:36 PM','1:45 PM'])
})

test('BIC Wylie uses the published offset and khutbah independent of daily Dhuhr',()=>{
  const text='Prayer times: Fajr: iqamah is at 6:30am Dhuhr: iqamah at 2:00pm Asr: iqamah at 4:00pm Maghreb: iqamah 10 minutes after Isha: iqamah at 7:15pm Jummah: Khutbah at 2:10pm Wylie, Texas December 25, 2026 Rajab 16, 1448 Fajr Dhuhr Asr Maghrib Isha Jummah 6:13 AM 12:27 PM 3:08 PM 5:27 PM 6:40 PM 2:00 PM'
  const t=parseDFW(53,text,date,1046)
  assert.deepEqual([t.fajr,t.dhuhr,t.maghrib,t.jummah1],['6:30 AM','2:00 PM','5:37 PM','2:10 PM'])
  assert.throws(()=>parseDFW(53,text,'2026-12-26'))
  assert.throws(()=>parseDFW(53,text.replace('10 minutes','15 minutes'),date,1046))
})

test('Maktab dated timetable uses AM only for Fajr and expires safely',()=>{
  const text='SALAAH TIMINGS Fajr: 6:40 Zuhr: 2:00 ASR: 4:30 Maghrib: Sunset+10 Isha: 8:00 Jumuah: 1:15 Updated: Nov-27-2026'
  const t=parseDFW(69,text,date,1049)
  assert.deepEqual([t.fajr,t.asr,t.maghrib,t.jummah1],['6:40 AM','4:30 PM','5:39 PM','1:15 PM'])
  assert.throws(()=>parseDFW(69,text,'2027-01-14',1049))
})
test('Dallas Islamic Foundation reads second column through next-prayer highlights',()=>{
  const text='Friday, December 25, 2026 · Rajab 16, 1448 AH NEXT PRAYER Dhuhr 12:29 PM Azan in 5h 35m Today’s prayer times PRAYER AZAN IQAMAH Fajr 6:15 AM 6:30 AM Dhuhr Next 12:29 PM 1:30 PM Asr 3:10 PM 4:00 PM Maghrib 5:30 PM 5:33 PM Isha 6:42 PM 7:30 PM Jumah - 1:30 PM'
  const t=parseDFW(81,text,date,1048)
  assert.deepEqual([t.dhuhr,t.maghrib,t.jummah1],['1:30 PM','5:33 PM','1:30 PM'])
  assert.throws(()=>parseDFW(81,text,'2026-12-26',1048))
})
test('Sajideen public widget separates both Friday services',()=>{
  const text='Little Elm, Texas 6:54AM 25 December 2026 16 Rajab 1448 Sunrise 07:29 AM Next Prayer Dhuhr · 02:00 PM Updated 6:54 AM Fajr ADHAN 06:15 AM IQAMAH 06:30 AM Dhuhr ADHAN 12:28 PM IQAMAH 02:00 PM Asr ADHAN 03:09 PM IQAMAH 04:00 PM Maghrib ADHAN 05:29 PM IQAMAH 05:36 PM Isha ADHAN 06:41 PM IQAMAH 07:15 PM Jumuah Jumuah 1 12:45 PM Jumuah 2 01:45 PM'
  const t=parseDFW(39,text,date,1049)
  assert.deepEqual([t.dhuhr,t.jummah1,t.jummah2],['2:00 PM','12:45 PM','1:45 PM'])
})

test('ISAT uses the dated iqama cards and only the prayer after the khutbah',()=>{
  const cards="Friday, December 25, 2026 Fajar 6:15 AM Adhan 6:40 AM Iqama Dhuhr 12:29 PM Adhan 01:00 PM Iqama Asr 3:10 PM Adhan 03:45 PM Iqama Maghrib 5:29 PM Adhan 5:39 PM Iqama Isha'a 6:42 PM Adhan 07:30 PM Iqama Jummah Prayer Khutbah: 1:40 PM | Prayer: 2:00 PM"
  const t=parseDFW(13,cards,date,1049)
  assert.deepEqual([t.fajr,t.asr,t.jummah1,t.jummah2],['6:40 AM','3:45 PM','2:00 PM',null])
  assert.throws(()=>parseDFW(13,cards,'2026-12-26'))
  assert.throws(()=>parseDFW(13,cards.replace('03:45','05:50'),date))
})
test('Sufaraa keeps each campus distinct and never borrows Friday from McKinney',()=>{
  const grid='Salat ul Jumma at Mckinney 2:00 PM Prayer Timings 25 Dec. (16 Rajab) Prayer Adhaan Iqamah Fajr 06:14 AM 06:45 AM Sunrise 07:28 AM Dhuhr 12:27 PM 02:00 PM Asr 03:08 PM 04:00 PM Maghrib 05:26 PM 05:31 PM Isha 06:39 PM 07:00 PM'
  const prosper=parseDFW(40,grid,date)
  const mckinney=parseDFW(41,grid.replace('02:00 PM','01:45 PM'),date)
  assert.deepEqual([prosper.dhuhr,prosper.jummah1,mckinney.dhuhr,mckinney.jummah1],['2:00 PM',null,'1:45 PM','2:00 PM'])
  assert.throws(()=>parseDFW(41,grid,'2026-12-26'))
  assert.throws(()=>parseDFW(41,grid.replace('Adhaan Iqamah','Iqamah Adhaan'),date))
})
test('Garland cards exclude the countdown and require a matching schedule date',()=>{
  const grid='Friday, Dec 25, 2026 NEXT PRAYER Fajr 6:14 AM Fajr الفجر 6:15AM Dhuhr الظهر 1:45PM Asr العصر 4:00PM Maghrib المغرب 5:30PM Isha العشاء 7:45PM Jumu’ah الجمعة 2:15PM Share Prayer Times'
  const t=parseDFW(44,grid,date,1047)
  assert.deepEqual([t.fajr,t.dhuhr,t.jummah1],['6:15 AM','1:45 PM','2:15 PM'])
  assert.throws(()=>parseDFW(44,grid,'2026-12-26'))
})
test('Wylie selects Friday salah in MOHID. Rahmania requires the local sunset and labels adhan',()=>{
  const wylie=parseDFW(50,mohid.replace('01:25 PM','02:00 PM'),date)
  assert.equal(wylie.jummah1,'2:00 PM')
  const grid='Current Iqamah Times Fajr 6:05 AM Dhuhr 2:00 PM Asr 4:00 PM Maghrib Sunset Isha 8:00 PM FRIDAY PRAYER Jumu’ah Adhan 1:30 PM'
  assert.throws(()=>parseDFW(73,grid,date))
  const result=parseDFW(73,grid,date,1047)
  assert.deepEqual([result.maghrib,result.jummah1,catalog.find(s=>s.id===73)?.friday],['5:27 PM','1:30 PM','Adhan'])
})
test('Friday-only locations never invent daily times or reuse prior Friday events',()=>{
  for(const [id,body,time] of [[4,'Friday Iqama 1 1:35 PM Friday Iqama 2 2:20 PM','1:35 PM'],[20,'Prayer Time Jummah 1:45 pm','1:45 PM'],[29,'Denton 2026-12-25 khutbah 1:45 pm','1:45 PM'],[61,"Jumu'ah: 1:30 PM Fajr 6:14 AM",'1:30 PM']] as const) {
    const t=parseDFW(id,body,date)
    assert.deepEqual([t.jummah1,t.fajr,t.dhuhr,t.isha],[time,null,null,null])
    assert.throws(()=>parseDFW(id,'',date))
  }
  assert.throws(()=>parseDFW(29,'Denton 2026-12-25 khutbah 1:45 pm','2026-12-26'))
})
test('Mesquite uses the season of the requested Friday and excludes the other season',()=>{
  const text='Prayer Times: 12:45 PM Arabic: Winter 3:00 PM Arabic: Summer 1:45 PM English: All year'
  const dec=parseDFW(46,text,date)
  const jul=parseDFW(46,text,'2027-07-15')
  const spring=parseDFW(46,text,'2027-03-15')
  assert.deepEqual([dec.jummah1,dec.jummah2,jul.jummah1,jul.jummah2,spring.jummah1,spring.jummah2],['12:45 PM','1:45 PM','1:45 PM','3:00 PM','1:45 PM',null])
})
test('Annoor uses the second column group and checks the full civil date',()=>{
  const text="Annoor Center Current Time 9 : 43 AM Current Date 25 DEC FRI 2026 Name Of Salat Fajar Dhuhr Asr Maghrib Isha'a Jumah Azan Time 6:15 AM 12:28 PM 3:10 PM 5:28 PM 6:41 PM Iqamah Time 6:35 AM 1:00 PM 4:10 PM 5:33 PM 7:30 PM 1:00 PM"
  const t=parseDFW(71,text,date)
  assert.deepEqual([t.fajr,t.dhuhr,t.asr,t.maghrib,t.isha,t.jummah1],['6:35 AM','1:00 PM','4:10 PM','5:33 PM','7:30 PM','1:00 PM'])
  assert.throws(()=>parseDFW(71,text,'2026-12-26'))
  assert.throws(()=>parseDFW(71,text.replace('Azan Time','Iqamah Time'),date))
})

test('Masjid Al-Islam reads its dedicated iqamah table and rejects malformed or swapped times', () => {
  const source = catalog.find(s => s.id === 55)!
  assert.equal(source.url, 'https://masjidalislam.org/prayer-times')
  const table = `Prayer Adhan Iqamah
    Fajr 6:15 AM 6:45 AM
    Sunrise 7:28 AM -
    Dhuhr 12:28 PM 1:45 PM
    Asr 3:10 PM 3:30 PM
    Maghrib 5:29 PM 10 min after Adhan
    Isha 6:42 PM 7:00 PM
    Jumu'ah 1:45 PM -`
  const parse = (text: string) => parseDFW(source.id, text, '2026-12-27', 1049)
  assert.deepEqual(parse(table), {
    fajr: '6:45 AM', dhuhr: '1:45 PM', asr: '3:30 PM', maghrib: '5:39 PM', isha: '7:00 PM',
    jummah1: '1:45 PM', jummah2: null, jummah3: null,
  })
  assert.equal(parse(table.replace('7:00 PM', '7:15 PM')).isha, '7:15 PM')
  assert.throws(() => parse(table.replace('7:00 PM', '7:0 PM')), /missing isha/)
  assert.throws(() => parse(table.replace('Adhan Iqamah', 'Iqamah Adhan')), /columns changed/)
})
