import { freshObservation, refreshCutoff } from '../lib/dallas-date'
import { roster } from './health'

type Row = {
  id:string
  name:string
  active:boolean
  friday_only?:boolean
  prayer_times?:{date:string,masjid_id:string,scraped_at?:string}|null
}

// Only catalog identifiers can enter SCRAPE_ONLY. Missing or ambiguous API
// records require a review. Never turn an empty selection into a full refresh.
const existing:Record<number,string>={
  100:'ICR',101:'EPIC',102:'AIA',103:'SMS',104:'VRIC',105:'Qalam',106:'IACC',
  107:'Yaseen',108:'IANT',109:'ICI',110:'MAS',111:'Allen',112:'MIA',113:'Frisco'
}

export function missingRefresh(daily:Row[],extra:Row[],date:string, now?:Date) {
  const cutoff = now && refreshCutoff(now)
  if(!Array.isArray(daily)||!Array.isArray(extra))throw Error('Expected public schedule arrays')
  const seen=new Set<string>()
  const ids=new Set<string>()
  const selected:string[]=[]
  for(const [rows,only] of [[daily,false],[extra,true]] as const){
    for(const r of rows){
      const s=roster.find(item=>item.name===r.name)
      if(!s||!r.id||ids.has(r.id)||seen.has(s.name)||r.active!==true||!!r.friday_only!==only||
         (s.adapter==='friday-only')!==only)throw Error('Unexpected public roster')
      seen.add(s.name)
      ids.add(r.id)
      const t=r.prayer_times
      if(t && (t.masjid_id!==r.id||!/^\d{4}-\d\d-\d\d$/.test(t.date)||t.date>date))throw Error('Invalid schedule reference')
      if(t?.date===date && (!now || !cutoff || freshObservation(t.scraped_at,cutoff,now)))continue
      const key=s.adapter==='existing'?existing[s.id]:'DFW'+s.id
      if(!key||!/^[A-Za-z0-9]+$/.test(key))throw Error('Unknown refresh key')
      selected.push(key)
    }
  }
  if(seen.size!==roster.length||(!now && selected.length===roster.length))throw Error('Check the deployment before recovery')
  return selected
}
