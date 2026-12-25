import { load } from 'cheerio'

// The site prints two copies of the calendar. Require an exact Dallas date,
// weekday and year, matching headers, and agreement between the copies.
export function wylieCalendar(html: string, date: string): string {
  const $ = load(html)
  const d = new Date(date+'T12:00:00Z')
  const year=date.slice(0,4)
  if (!$('select option[selected]').toArray().some(el => $(el).text().trim() === year)) {
    throw Error('Wylie calendar year unavailable')
  }
  const day = date.slice(-2)+' '+d.toLocaleString('en-US',{month:'short',timeZone:'UTC'})
  const weekday = d.toLocaleString('en-US',{weekday:'short',timeZone:'UTC'})
  const schedules = new Set<string>()
  $('table').each((_,table)=>{
    const rows=$(table).find('tr')
    const cells=(row: typeof table)=>$(row).find('td,th').toArray().map(c=>$(c).text().trim().replace(/\s+/g,' '))
    const header=cells(rows.first().get(0) ?? table)
    if (header.join(' ').toLowerCase()!=='date day fajr adhaan fajr iqamah sunrise dhuhr adhaan dhuhr iqamah asr adhaan asr iqamah maghrib adhaan maghrib iqamah isha adhaan isha iqamah') return
    rows.each((_,row)=>{
      const cols=cells(row)
      if(cols.length!==13 || cols[0]!==day || cols[1]!==weekday) return
      const prayers=['Fajr','Dhuhr','Asr','Maghrib','Isha']
      schedules.add([2,5,7,9,11].map((col,i)=>prayers[i]+' '+cols[col]+' '+cols[col+1]).join(' '))
    })
  })
  if(schedules.size!==1) throw Error('Wylie calendar date unavailable or ambiguous')
  return [...schedules][0]
}

// Read the document itself so video, ad and analytics load times do not
// determine whether the iqamah schedule can be refreshed.
export function wylieHomepage(html: string) {
  const $ = load(html)
  $('script,svg,style,noscript').remove()
  return $('body').find('*').contents().filter((_,node)=>node.type==='text')
    .map((_,node)=>$(node).text()).get().join(' ').replace(/\s+/g,' ')
}
