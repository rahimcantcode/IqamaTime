import catalog from '../data/dfw.json'
import { nextFriday } from '../lib/friday'
import { parseTime } from '../lib/prayer-utils'
import { validatePrayerTimes } from '../scrapers/validation'
import type { MasjidWithPrayers, PrayerTimes } from '../types'

export const roster=catalog.filter(s=>!['directory','hold','inspect'].includes(s.adapter))
const keys=['fajr','dhuhr','asr','maghrib','isha'] as const
function minutes(raw:string) {
  const [h,m]=parseTime(raw) ?? [NaN,NaN]
  return h*60+m
}
export function warningTier(percentage:number) {
  return [90,75,50].find(threshold=>percentage>=threshold)
}
export function expirations(date:string) {
  const deadlines = roster.flatMap(s=>s.validThrough ? [{name:s.name,through:s.validThrough}] : [])
  deadlines.push({name:'MAS Dallas annual data and Al-Mu’min chart review',through:date.slice(0,4)+'-12-31'})
  return deadlines.flatMap(({name,through})=>{
    const left=(Date.parse(through)-Date.parse(date))/86400000
    if(left>14) return []
    const tier=left<0?'expired':left===0?'last day':left<=1?'1 day':left<=7?'7 days':'14 days'
    return [name+' · '+tier+' · valid through '+through]
  })
}
export function inspectSchedules(daily:MasjidWithPrayers[], extra:MasjidWithPrayers[], date:string,
  prior:PrayerTimes[]=[], sunset?:number) {
  if(!Array.isArray(daily)||!Array.isArray(extra)) throw Error('Unexpected API format')
  const errors:string[]=[], warnings:string[]=[]
  const byName=new Map<string,MasjidWithPrayers>()
  for(const [rows,only] of [[daily,false],[extra,true]] as const) {
    for(const row of rows){
      const source=roster.find(s=>s.name===row.name)
      if(!source || !row.active || only!==(source.adapter==='friday-only') || !!row.friday_only!==only ||
        byName.has(row.name)) errors.push('Unexpected, duplicate or misplaced masjid: '+row.name)
      byName.set(row.name,row)
    }
  }
  const status=roster.map(s=>{
    const row=byName.get(s.name)
    const t=row?.prayer_times
    const issues:string[]=[]
    const review:string[]=[]
    if(!row) issues.push('missing from API')
    else if(!t || t.date!==date || t.masjid_id!==row.id) issues.push('missing, mismatched or stale row')
    else {
      try {
        validatePrayerTimes({...t,masjidName:s.name})
      } catch(e){ issues.push(e instanceof Error?e.message:'invalid data') }
      if (t.jummah1 && (!t.friday_date || t.friday_date>date || nextFriday(t.friday_date)!==nextFriday(date)))
        issues.push('Friday service outside current week')
      if(s.fridayConflict) {
        if(t.jummah1) issues.push('disputed service still published')
        review.push('confirm both Friday sources')
      } else if(s.friday==='First adhan') {
        if(t.jummah1) issues.push('first adhan in service column')
      } else if(s.id!==40 && (!t.jummah1 || t.friday_date!==date)) {
        const message='Friday time not independently refreshed today'
        if(date===nextFriday(date)) issues.push(message)
        else review.push(message)
      }
      const yesterday=prior.find(p=>p.masjid_id===row.id)
      for (const k of keys){
        const old=yesterday?.[k], value=t[k]
        if(old && value && Math.abs(minutes(old)-minutes(value))>=30) review.push(k+' '+old+' to '+value)
      }
      // A regional reference is a warning only. Different locations have different sunsets.
      if(t.maghrib && sunset && (minutes(t.maghrib)<sunset-10 || minutes(t.maghrib)>sunset+45))
        review.push('verify local sunset')
    }
    errors.push(...issues.map(x=>s.name+': '+x))
    warnings.push(...review.map(x=>s.name+': '+x))
    return {name:s.name,only:s.adapter==='friday-only',issues,review}
  })
  return {errors,warnings,status}
}
