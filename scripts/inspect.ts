import { appendFileSync } from 'node:fs'
import { dallasDate, previousDate } from '../lib/dallas-date'
import { expirations, inspectSchedules } from './health'
import { getSupabase } from '../scrapers/database'
import type { PrayerTimes } from '../types'

const base='https://iqamatime-v2.vercel.app'
const date=dallasDate()
async function read(path:string) {
  const start=Date.now()
  const r=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(20000)})
  if(!r.ok) throw Error(path+' HTTP '+r.status)
  const text=await r.text()
  const ms=Date.now()-start
  console.log(path,ms+'ms')
  if(ms>5000) console.warn('::warning::Slow production response '+path)
  return text
}
async function main(){
  const [home,updates,daily,friday]=await Promise.all(['/', '/updates','/api/prayers','/api/prayers?schedule=friday-only'].map(read))
  const previous:PrayerTimes[]=[]
  const extraAlerts:string[]=[]
  const problems:string[]=[]
  if(!home.includes('IqamaTime') || home.includes('Prayer data is temporarily unavailable')) problems.push('Empty homepage')
  if(!updates.includes('<article') || updates.includes('Live updates could not be loaded')) problems.push('Updates unavailable')
  if(process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const db=getSupabase()
    const {data,error}=await db.from('prayer_times').select('masjid_id,fajr,dhuhr,asr,maghrib,isha').eq('date',previousDate(date))
    if(error || !data?.length) extraAlerts.push('Yesterday comparison unavailable')
    else previous.push(...data as PrayerTimes[])
    const events=await db.from('community_events').select('source_name,scraped_at').eq('active',true)
      .order('scraped_at',{ascending:false}).limit(1000)
    if(events.error || !events.data?.length) problems.push('Event freshness unavailable')
    else {
      const latest=new Map<string,string>()
      for(const e of events.data) if(!latest.has(e.source_name)) latest.set(e.source_name,e.scraped_at)
      for(const name of ['EPIC Masjid','SMS Masjid of Sachse','Qalam Institute','IANT','MAS Dallas']) {
        if(!latest.has(name)) extraAlerts.push('No active events for '+name)
      }
      for(const [name,stamp] of latest) if(Date.now()-Date.parse(stamp)>8*86400000) extraAlerts.push(name+' events over eight days old')
    }
  }
  let sunset
  try {
    const day=date.split('-').reverse().join('-')
    const r=await fetch('https://api.aladhan.com/v1/timingsByCity/'+day+'?city=Richardson&country=US&method=2',{signal:AbortSignal.timeout(9000)})
    const data=(await r.json()).data
    if(!r.ok || data.date.gregorian.date!==day || !/^\d\d:\d\d$/.test(data.timings.Sunset)) throw Error()
    const [h,m]=data.timings.Sunset.split(':').map(Number)
    sunset=h*60+m
  } catch {extraAlerts.push('Adhan and sunset reference unavailable')}
  const report=inspectSchedules(JSON.parse(daily),JSON.parse(friday),date,previous,sunset)
  const errors=[...problems,...report.errors]
  const warnings=[...extraAlerts,...report.warnings,...expirations(date)]
  for(const problem of errors) console.error('::error::'+problem.replace(/[\r\n]/g,' '))
  for(const warning of warnings) console.warn('::warning::'+warning.replace(/[\r\n]/g,' '))
  const good=report.status.filter(row=>!row.issues.length)
  const summary=['## IqamaTime · '+date,
    good.filter(r=>!r.only).length+' daily and '+good.filter(r=>r.only).length+' Friday-only schedules passed. '+errors.length+' errors, '+warnings.length+' reviews.',
    ...[...errors,...warnings].map(t=>'- '+t.replace(/[<>\r\n]/g,' ')),
    '', '| Masjid | Schedule | Review |','|---|---|---|',
    ...report.status.map(s=>'| '+s.name+' | '+(s.issues.join(', ')||'Current')+' | '+s.review.join(', ')+' |')].join('\n')
  console.log(summary.split('\n')[1])
  if(process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary+'\n')
  if(errors.length) process.exitCode=1
}
main().catch(e=>{ console.error(e instanceof Error?e.message:'Check failed');process.exitCode=1 })
