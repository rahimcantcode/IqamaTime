import { nextFriday } from '../lib/friday'
import { normalizeTime, compareTimesAsc } from './normalizeTime'
import { parseTime } from '../lib/prayer-utils'
import type { TimesOnly } from './database'
import catalog from '../data/dfw.json'
import { validatePrayerTimes } from './validation'

const daily = ['fajr','dhuhr','asr','maghrib','isha'] as const
const mohidIds = new Set([2,3,5,6,7,50])
const clock = String.raw`(\d{1,2}:\d{2}\s*[ap]m)`
const time = new RegExp(clock, 'gi')
const compact = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[’‘ʿ']/g,'').replace(/\s+/g,' ').replace(/\b(?:fajar)\b/ig,'Fajr')
  .replace(/\b(?:zuhr|duhar|duhr|dhuhur)\b/ig,'Dhuhr').replace(/\baser\b/ig,'Asr')
  .replace(/\bmaghreb\b/ig,'Maghrib').replace(/\bishaa\b/ig,'Isha').trim()
const mins = (s: string) => { const p = parseTime(s); return p ? p[0]*60+p[1] : NaN }
const plus = (n: number) => normalizeTime(Math.floor(n/60)+':'+String(n%60).padStart(2,'0'))
const rx = (s: string) => new RegExp(s.replaceAll('@',clock),'i')

function friday(id: number, text: string): string[] {
  // When both are published, use the salah time. Never count the khutbah as another service.
  const patterns: Record<number,string> = {
    0: 'jumm[a-z]* (?:time )?-?iqamah?: *@|khutbah: *@ +-?iqamah?: *@',
    1: 'jumuah [123](?: ,? ?next prayer)? khutbah @ salah @',
    8: '(?:1st|2nd|3rd) jumuah @ @',
    10: '(?:first|second|third) service @',
    11: 'jumuah(?: [123])? @',
    14: '(?:arabic|english) @',
    12: 'jummah prayer [123] khutbah: *@ *[|] *prayer: *@',
    13: 'jummah prayer khutbah: *@ *[|] *prayer: *@',
    17: 'jummah [(]friday[)] @ @',
    18: 'jumuah(?: [123])? @',
    20: 'prayer time jummah @',
    61: 'jumuah: *@',
    25: 'khutbah @\\.? prayer @',
    26: '(?:first|second|third) jumuah @ adhan · iqamah @',
    27: 'jumuah [123] (?:khutbah ){1,2}@ iqamah @',
    28: 'jummah(?: [123])? @ @',
    29: 'denton khutbah @',
    30: 'jumuah @',
    31: 'khutbah: *@ salah: *@',
    57: 'jummah(?: [123])? @ @',
    42: 'jumuah khutba @',
    35: '(?:first|second|third) khutbah @',
    38: '(?:1st|2nd|3rd) jumuah lecture: *@ salah: *@',
    46: 'listed service @',
    47: '(?:1st|2nd|3rd) jumuah @',
    49: 'jumuah @ iqamah @',
    53: 'jummah: *khutbah at @',
    55: 'jumuah @',
    58: 'khutbah: *@ prayer: *@',
    59: 'jumuah(?: [123])? @',
    39: 'jumuah [123] @',
    40: 'salat ul jumma at prosper @',
    41: 'salat ul jumma at mckinney @',
    44: 'jumuah @',
    73: 'friday prayer jumuah adhan @',
    69: 'jumuah: *@',
    81: 'jumah (?:next )?[^0-9]{0,8}@',
    74: 'friday-home .*?jumuah @',
    77: 'khutbah @',
  }
  if (id===14) text=text.replace(/\b(Arabic|English) ([1-3]:\d\d)\b(?! *[ap]m)/gi,'$1 $2 PM')
  const pattern = patterns[id] ?? 'friday iqama[h]?(?: [123])? @'
  const services = [...text.matchAll(new RegExp(pattern.replaceAll('@',clock),'gi'))]
    .map(m => normalizeTime(m[0].match(time)?.at(-1)))
    .filter((t): t is string => t !== null && mins(t)>=11*60 && mins(t)<=17*60)
  return [...new Set(services)].sort(compareTimesAsc).slice(0,3)
}

function checkDate(text: string, date: string) {
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
  const m = text.match(/\b(?:(\d{1,2})[ -])?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[ -](?:(\d{1,2}),? )?(20\d\d)\b/i)
  if (!m || !(m[1] || m[3])) return
  const month = months.findIndex(x=>x.toLowerCase()===m[2].toLowerCase())+1
  const reported = [m[4],String(month).padStart(2,'0'),(m[1]||m[3]).padStart(2,'0')].join('-')
  if (reported !== date) throw Error('Source shows '+reported+' instead of '+date)
}

export function parseDFW(id: number, raw: string, date: string, sunset?: number): TimesOnly {
  let text = compact(raw)
  if (id === 55 && !/^Prayer Adhan Iqamah /i.test(text)) {
    throw Error('Masjid Al-Islam prayer columns changed')
  }
  if(id===71) {
    const d = new Date(date+'T12:00:00Z')
    const labels = ['day','month','weekday','year'].map(k =>
      new Intl.DateTimeFormat('en-US',{timeZone:'UTC',[k]:k==='year'||k==='day'?'numeric':'short'}).format(d))
    const header = text.match(/Annoor Center .*?current date 0?(\d\d?) ([a-z]{3}) ([a-z]{3}) (20\d\d)/i)
    if(!header || header.slice(1).join(' ').toLowerCase()!==labels.join(' ').toLowerCase()) throw Error('Annoor calendar missing or stale')
    const times = text.match(rx('name of salat fajr dhuhr asr maghrib isha jumah azan time @ @ @ @ @ iqamah time @ @ @ @ @ @'))
    if(!times) throw Error('Annoor daily columns changed')
    text=daily.map((key,i)=>key+' '+times[6+i]).join(' ')+' Friday Iqama '+times[11]
  }
  if(id===46) {
    text=text.replace(/[\u200B\s]+/g,' ')
    const list=text.match(rx('Prayer Times: *@ Arabic: *Winter @ Arabic: *Summer @ English: *All year'))
    if(!list) throw Error('Seasonal Mesquite schedule missing')
    // The site gives no switch date. Only publish the seasonal sitting in unambiguous months.
    const md=nextFriday(date).slice(5)
    const arabic=md>='12-22'||md<'03-01' ? list[1] : md>='06-22'&&md<'09-01' ? list[2] : null
    text='Listed service '+list[3]+(arabic?' Listed service '+arabic:'')
  }
  if(id===29) text=text.replaceAll('Denton '+nextFriday(date)+' khutbah','Denton khutbah')
  if(id===13 || id===44) {
    const label=text.match(/\b[a-z]+ \d{1,2}, 20\d\d\b/i)?.[0]
    if(!label) throw Error('Prayer date missing')
    checkDate(label,date)
    if(id===44) {
      // Skip the moving Next Prayer card, which may show a different clock.
      const grid=text.match(/Fajr [\u0600-\u06ff]+ .*?(?= Share Prayer Times|$)/i)
      if(!grid) throw Error('Garland prayer cards missing')
      text=grid[0].replace(/ [\u0600-\u06ff]+ /g,' ')
    }
  }
  if(id===40 || id===41) {
    const d=new Date(date+'T12:00:00Z')
    const day=text.match(/Prayer Timings (\d\d?) ([a-z]{3})[a-z]*\.? /i)
    if(!day || Number(day[1])!==d.getUTCDate() ||
       day[2].toLowerCase()!==d.toLocaleString('en-US',{timeZone:'UTC',month:'short'}).toLowerCase() ||
       !/prayer adhaan iqamah/i.test(text)) throw Error('Incorrect Sufaraa date or columns')
  }
  if(id===73) {
    text=text.split(/current iqamah times /i)[1]?.split(/plan your visit/i)[0] ?? ''
    if(!sunset || !/maghrib sunset isha/i.test(text)) throw Error('Rahmania sunset rule unavailable')
    text=text.replace(/maghrib sunset isha/i,'Maghrib '+plus(sunset)+' Isha')
  }
  if(id===69) {
    const schedule=text.split(/salaah timings/i)[1] ?? ''
    const m=schedule.match(/Fajr: *(\d\d?:\d\d) Dhuhr: *(\d\d?:\d\d) Asr: *(\d\d?:\d\d) Maghrib: *Sunset *\+ *10 Isha: *(\d\d?:\d\d) Jumuah: *(\d\d?:\d\d) Updated: *([a-z]{3})-(\d\d?)-(20\d\d)/i)
    if(!m || !sunset) throw Error('Maktab dated schedule unavailable')
    const issued=Date.parse(m[6]+' '+m[7]+', '+m[8]+' 12:00 UTC')
    const age=Date.parse(date+'T12:00Z')-issued
    if(!Number.isFinite(age) || age<0 || age>45*86400000) throw Error('Maktab schedule needs review')
    text='Fajr '+m[1]+' AM Dhuhr '+m[2]+' PM Asr '+m[3]+' PM Maghrib '+plus(sunset+10)+' Isha '+m[4]+' PM Jumuah: '+m[5]+' PM'
  }
  if(id===81 || id===39) {
    const start=text.search(id===81 ? /prayer azan iqamah/i : /sunrise \d/i)
    if(start<0) throw Error('Daily table missing')
    const dateText=text.slice(Math.max(0,start-205),start)
    if(!/20\d\d/.test(dateText)) throw Error('Calendar date missing')
    checkDate(dateText,date)
    text=text.slice(start).replace(/ NEXT /ig,' ')
  }
  let block = text
  if([11,18,31,59].includes(id)) checkDate(text.slice(0,230),date)
  if ([1,8,12,17,18,25,47,59,77].includes(id)) {
    const section = text.match(/(?:PRAYER TIMINGS|Daily Prayer Timings|Today.s? Prayer Times|Today This Week|Salah Athan Iqamah|Prayer Times 1\d Rajab)[\s\S]{0,650}/i)
    if(section) checkDate(section[0],date)
  }
  const values: TimesOnly = {fajr:null,dhuhr:null,asr:null,maghrib:null,isha:null,jummah1:null,jummah2:null,jummah3:null}
  const services = friday(id,text)
  ;[values.jummah1, values.jummah2, values.jummah3] = [services[0]??null,services[1]??null,services[2]??null]
  const source = catalog.find(s=>s.id===id)
  if(source?.adapter==='friday-only') {
    validatePrayerTimes({masjidName:source.name,date,...values})
    return values
  }
  if (id===74 || id===0) {
    // Keller prints the start time before iqamah. Unity prints the iqamah above adhan.
    const d = new Date(date+'T12:00:00Z')
    const month = d.toLocaleString('en-US',{timeZone:'UTC',month:'long'})
    if (id===0) {
      const heading = month+' '+d.getUTCDate()+', '+d.getUTCFullYear()
      const start = text.indexOf(heading)
      const row = start<0 ? [] : text.slice(start+heading.length).split(/[A-Za-z]+ \d{1,2}, 20\d\d/)[0].match(time)
      if(!row || row.length<11) throw Error('Keller calendar has no daily row')
      ;[1,4,6,8,10].forEach((idx,i)=>{values[daily[i]]=normalizeTime(row[idx])})
    } else {
      const m = text.match(/(?:sun|mon|tue|wed|thu|fri|sat) (\d+) today (.*?)(?= (?:sun|mon|tue|wed|thu|fri|sat) \d+ | bold:|$)/i)
      if(!m || +m[1]!==d.getUTCDate() || !text.includes(month+' '+d.getUTCFullYear())) throw Error('Unity date missing')
      const row = m[2].replace(/jumuah/ig,'00:00 AM').match(time)
      if(row?.length!==10) throw Error('Unexpected Unity columns')
      daily.forEach((k,i)=>{values[k]=normalizeTime(row[2*i])})
    }
  } else {
    if(id===30) {
      checkDate(text.slice(0,145),date)
      block = text.replace(/ NEXT /ig,' ').replace(/[\u0600-\u06ff]+ /g,'')
        .replace(/ ATHAN /ig,' ').replace(/ IQAMA \+(\d{1,2})(?= |$)/ig,' +$1 min').replace(/ IQAMA /ig,' ')
    }
    if(id===38) block = text.split(/adhan until iqamah /i)[1] ?? ''
    if(mohidIds.has(id)) {
      block = text.split(/jummah\/other prayer iqamah? (?:a(?:than|dhan|zaan) )?/i)[1] ?? ''
    }
    for (const key of daily) {
      let found: string | undefined
      if(mohidIds.has(id)) {
        found = block.match(rx(key+' @'))?.[1]
      } else if ([1,10,27,39,77].includes(id)) {
        const match=block.match(rx(key+'(?: ?[,|]? ?(?:next prayer|next|now))? (?:starts|adhan) *(\\d{1,2}:\\d\\d(?: *[ap]m)?) *[|]? *iqamah *(\\d{1,2}:\\d\\d(?: *[ap]m)?)'))
        found=match?.[2]
        if(found && id===77 && !/[ap]m/i.test(found)) found+=key==='fajr'?' AM':' PM'
      } else if (id===12 || id===13) {
        found = block.match(rx(key+' @ adhan @ iqama'))?.[2]
      } else if (id===26) {
        found = block.match(rx(key+' adhan @ @ iqamah'))?.[2]
      } else if(id===14) {
        found=block.match(rx(key+' athan @ iqama @'))?.[2]
      } else if([44,69,71,73].includes(id)) {
        found=block.match(rx(key+' @'))?.[1]
      } else if (id===53) {
        found = block.match(rx(key+': *iqamah (?:is )?at @'))?.[1]
        if(key==='maghrib' && /maghrib: *iqamah 10 minutes after(?: +isha:| +sunset)/i.test(block)){
          const dateLabel=new Date(date+'T12:00Z').toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'})
          const own=block.split('Wylie, Texas '+dateLabel)[1]?.match(rx('Fajr Dhuhr Asr Maghrib Isha Jummah @ @ @ @ @'))
          if(own) values.maghrib=plus(mins(own[4])+10)
        }
      } else if (id===58) {
        found = block.match(rx(key+' (?:azaan (?:@ )?)?iqamah? @'))?.[2] ?? block.match(rx(key+' (?:azaan )?iqamah? @'))?.[1]
      } else if(id===38) {
        const section=block.split(new RegExp('\\b'+key+' ','i'))[1]?.split(/dhuhr|asr |maghrib|isha|1st jumuah/i)[0]
        const fields = section?.match(time)
        if(fields?.length === (key==='maghrib'?3:4)) found=fields.at(-1)
      } else if([8,11,17,18,25,28,30,31,35,40,41,42,47,49,55,57,59,81].includes(id)) {
        if(id===30) {
          const delay = block.match(rx(key+' @ \\+(\\d{1,2}) min'))
          if(delay && +delay[2]<=30) values[key]=plus(mins(delay[1])+Number(delay[2]))
        }
        found = block.match(rx(key+' (?:\\(hanafi\\) )?@\\.? @'))?.[2]
        if([17,55].includes(id) && !found) {
          const relative = block.match(rx(key+' @ (\\d{1,2}) min(?:utes)? after (?:the )?a(?:th|dh)an'))
          if(relative && +relative[2]<=45) values[key]=plus(mins(relative[1]) + Number(relative[2]))
        }
      }
      if(found) values[key]=normalizeTime(found)
    }
    const offset = block.match(/maghrib (?:iqamah )?(?:sunset *\+ *(\d{1,2})|(\d{1,2}) minutes after sunset)/i)
    if(!values.maghrib && offset && sunset && + (offset[1]??offset[2]) <= 30) {
      values.maghrib = plus(sunset+Number(offset[1]??offset[2]))
    }
  }
  if ([10,26].includes(id) && !values.dhuhr && !/jumuah adhan/i.test(text)) throw Error('Missing midday prayer')
  validatePrayerTimes({masjidName:catalog.find(s=>s.id===id)?.name ?? String(id), date, ...values})
  const minutes = daily.map(k=>mins(values[k] ?? values.jummah1!))
  if (minutes[0]<210 || minutes[0]>510 || minutes[1]<690 || minutes[1]>930 ||
      minutes[2]<840 || minutes[3]<1000 || minutes[3]>1305 || minutes[4]>1395 ||
      minutes.some((n,i)=>i>0 && n<=minutes[i-1])) throw Error('Implausible daily sequence')
  if(sunset && (minutes[3]<sunset-4 || minutes[3]>sunset+35)) throw Error('Maghrib disagrees with local sunset')
  return values
}
