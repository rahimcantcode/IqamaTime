import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { gunzipSync, gzipSync } from 'node:zlib'

// Private bucket only. The service secret never leaves the database client or this process.
function key(secret:string,salt:Buffer){
  return Buffer.from(hkdfSync('sha256',secret,salt,'iqamatime:backup:v1',32))
}
export function seal(bytes:Buffer, secret:string){
  const salt=randomBytes(32), iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',key(secret,salt),iv)
  const data=Buffer.concat([cipher.update(gzipSync(bytes)),cipher.final()])
  return Buffer.concat([salt,iv,cipher.getAuthTag(),data])
}
export function openSnapshot(bytes:Buffer,secret:string){
  const decipher=createDecipheriv('aes-256-gcm',key(secret,bytes.subarray(0,32)),bytes.subarray(32,44))
  decipher.setAuthTag(bytes.subarray(44,60))
  return gunzipSync(Buffer.concat([decipher.update(bytes.subarray(60)),decipher.final()]),{maxOutputLength:64*1024*1024})
}
export const tables=['masjids','prayer_times','community_events','app_users','user_settings','user_prayer_checkins'] as const
type Row=Record<string,unknown>
export type Tables=Record<typeof tables[number],Row[]>
export function validateSnapshot(data:Tables) {
  for(const t of tables) {
    if(!Array.isArray(data[t]))throw Error('Missing table '+t)
    const ids=data[t].map(row=>row[t==='user_settings'?'user_id':'id'])
    if(ids.some(id=>!id)||new Set(ids).size!==ids.length)throw Error('Invalid table keys: '+t)
  }
  if(!data.masjids.length||!data.prayer_times.length)throw Error('Empty schedules')
  const masjids=new Set(data.masjids.map(r=>r.id)), users=new Set(data.app_users.map(r=>r.id))
  if(data.prayer_times.some(r=>!masjids.has(r.masjid_id)) ||
      data.community_events.some(r=>r.masjid_id && !masjids.has(r.masjid_id)) ||
      data.user_settings.some(r=>!users.has(r.user_id)) ||
      data.user_prayer_checkins.some(r=>!users.has(r.user_id)))throw Error('Incomplete snapshot relationships')
}
