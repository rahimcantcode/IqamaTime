// Loaded only by local Playwright servers. Exercise the real anonymous reader
// without relaxing its HTTPS allowlist or making calls to a live database.
import { randomUUID } from 'node:crypto'
import sites from '../data/dfw.json' with { type:'json' }
import locations from '../data/dfw-coordinates.json' with { type:'json' }

const host='https://fixture.supabase.co'
if (process.env.NEXT_PUBLIC_SUPABASE_URL!==host ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!=='fixture' || process.env.VERCEL) {
  throw Error('This fixture requires an isolated test build')
}
const now=new Date()
const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago'}).format(now)
const mosques=sites.filter(s=>locations[s.name]).map(s=>({
  name:s.name,id:randomUUID(),city:s.city,website_url:s.url,active:true,created_at:now.toISOString()
}))
const times=mosques.map(m=>({id:randomUUID(),masjid_id:m.id,date,scraped_at:now.toISOString(),
  fajr:'6:30 AM',dhuhr:'1:45 PM',asr:'3:50 PM',maghrib:'5:34 PM',isha:'7:45 PM',jummah1:'1:15 PM',jummah2:'2:30 PM',jummah3:null}))
const original=globalThis.fetch
globalThis.fetch=async(input,init)=>{
  const url=new URL(input.url??input)
  if(url.origin===host) {
    if(url.pathname==='/rest/v1/masjids') return Response.json(mosques)
    if(url.pathname==='/rest/v1/prayer_times') return Response.json(times)
    throw Error('Unexpected fixture query')
  }
  if(url.hostname==='api.aladhan.com') return Response.json({})
  return original(input,init)
}
