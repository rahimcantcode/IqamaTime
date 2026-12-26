import catalog from '../data/dfw.json'
import type { TimesOnly } from './database'
import { normalizeTime } from './normalizeTime'
import { validatePrayerTimes } from './validation'

// Transcribed from the public timetable images. Every refresh also checks the exact
// rendering of the table. Re-review any change before updating the fingerprint.
export function posterTimes(id: number, date: string, sunset: number | undefined): TimesOnly {
  if(!sunset || sunset<1000 || sunset>1290) throw Error('Local sunset unavailable')
  const monthDay=date.slice(5)
  let row: [string,string,string,number,string,string] | undefined
  const through = catalog.find(s=>s.id===id)?.validThrough
  if (id===15 && date >= '2026-12-01' && through && date <= through) {
    // Two calls precede ONE service. The first adhan is at 1:30 PM.
    row=[date<='2026-12-10'?'6:15 AM':'6:30 AM','2:00 PM',date<='2026-12-20'?'4:15 PM':'4:30 PM',0,'7:30 PM','1:30 PM']
  }
  if (id===19) {
    // Al-Mu'min yearly chart. Leave any unpublished dates blank.
    const periods: [string,string,string,string,string,string][]=[
      ['01-01','01-15','6:35','1:00','3:35','7:30'],
      ['01-16','01-31','6:35','1:00','3:45','7:30'],
      ['02-01','02-15','6:30','1:00','4:00','7:30'],
      ['02-16','02-28','6:15','1:00','4:10','7:45'],
      ['03-01','03-12','6:15','1:00','4:10','8:00'],
      ['03-13','03-20','6:45','2:00','5:10','9:00'],
      ['03-21','03-31','6:35','2:00','5:10','9:10'],
      ['04-01','04-15','6:20','2:00','5:15','9:15'],
      ['04-16','04-30','6:15','2:00','5:15','9:30'],
      ['05-01','05-15','6:00','2:00','5:15','9:45'],
      ['05-16','05-31','5:45','2:00','5:15','10:00'],
      ['06-01','06-30','5:45','2:00','5:30','10:10'],
      ['07-01','07-15','5:45','2:00','5:30','10:10'],
      ['07-16','07-31','5:45','2:00','5:30','10:00'],
      ['08-01','08-20','6:00','2:00','5:30','9:45'],
      ['08-21','08-31','6:15','2:00','5:15','9:30'],
      ['09-01','09-10','6:15','2:00','5:15','9:10'],
      ['09-11','09-20','6:30','2:00','5:15','9:00'],
      ['09-21','09-30','6:30','2:00','5:00','8:45'],
      ['10-01','10-15','6:35','2:00','4:45','8:30'],
      ['10-16','10-30','6:45','2:00','4:45','8:15'],
      ['11-01','11-15','6:15','1:00','3:30','7:30'],
      ['11-16','11-30','6:30','1:00','3:30','7:30'],
      ['12-01','12-31','6:30','1:00','3:30','7:30'],
    ]
    const item=periods.find(([a,b])=>monthDay>=a && monthDay<=b)
    if(item) row=[item[2]+' AM',item[3]+' PM',item[4]+' PM',10,item[5]+' PM','1:45 PM']
  }
  if (!row) throw Error('No reviewed timetable for '+date)
  const [fajr,dhuhr,asr,offset,isha,jummah1]=row
  const m=sunset+offset
  const maghrib=normalizeTime(Math.floor(m/60)+':'+String(m%60).padStart(2,'0'))
  const times={fajr,dhuhr,asr,maghrib,isha,jummah1,jummah2:null,jummah3:null}
  validatePrayerTimes({masjidName:String(id),date,...times})
  return times
}
