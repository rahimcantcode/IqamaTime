import { writeFileSync } from 'node:fs'
import { dallasDate, dallasMinutes } from '../lib/dallas-date'
import { getSupabase } from '../scrapers/database'
import { warningTier } from './health'
import { openSnapshot, seal, tables, validateSnapshot, type Tables } from './snapshot'

const bucket='iqamatime-private-recovery-v1'
const max=8*1024*1024
const date=dallasDate()
async function run(){
  const catchUp = !process.argv[2] && process.env.BACKUP_IF_MISSING==='1'
  // Allow the 04:24 Dallas job a full hour before considering a catch-up.
  if(catchUp && dallasMinutes()<324) return
  const db=getSupabase()
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY!
  const restore=process.argv[2]
  const storage=db.storage
  const listing=await storage.listBuckets()
  if(listing.error) throw Error('Cannot list buckets')
  if(!listing.data.some(b=>b.id===bucket) && !restore) {
    const result=await storage.createBucket(bucket,{ public:false,fileSizeLimit:max })
    if(result.error) throw Error('Private backup storage unavailable')
  }
  const info=await storage.getBucket(bucket)
  if(info.error || info.data.public!==false) throw Error('Private bucket required')
  const store=storage.from(bucket)
  if(catchUp) {
    const today=await store.list('',{search:date+'.bin',limit:10})
    if(today.error) throw Error('Cannot check backup coverage')
    if(today.data.some(entry=>entry.name===date+'.bin')){
      console.log('Today already has a recovery copy. No second snapshot needed.')
      return
    }
  }
  async function read(file:string){
    const copy=await store.download(file)
    if(copy.error)throw Error('Snapshot download failed')
    const bytes=openSnapshot(Buffer.from(await copy.data.arrayBuffer()),secret)
    const snapshot=JSON.parse(bytes.toString())
    if(snapshot.version!==1 || snapshot.date+'.bin'!==file)throw Error('Snapshot header mismatch')
    validateSnapshot(snapshot.data)
    return bytes
  }
  if(restore){
    if(process.env.CI || !/^\d{4}-\d\d-\d\d$/.test(restore)) throw Error('Use a local restore date')
    writeFileSync('recovery-'+restore+'.json',await read(restore+'.bin'),{flag:'wx',mode:0o600})
    return
  }
  const snapshot={} as Tables
  let size=0
  for(const table of tables){
    const rows=snapshot[table]=[] as Record<string,unknown>[]
    const key=table==='user_settings'?'user_id':'id'
    let cursor=''
    for(;;) {
      let q=db.from(table).select('*').order(key).limit(500)
      if(cursor) q=q.gt(key,cursor)
      const {data,error}=await q
      if(error) throw Error('Could not back up '+table)
      if(!data.length)break
      size+=Buffer.byteLength(JSON.stringify(data))
      if(size>24*1024*1024) throw Error('Backup read budget reached. Review retention.')
      rows.push(...data)
      cursor=String(data.at(-1)[key])
      if(!cursor || cursor==='undefined')throw Error('Missing cursor')
    }
  }
  validateSnapshot(snapshot)
  const original=Buffer.from(JSON.stringify({date,version:1,data:snapshot}))
  const sealed=seal(original,secret)
  if(sealed.length>max)throw Error('Archive exceeds the local storage budget')
  const tier=warningTier(100*sealed.length/max)
  if(tier)console.warn('::warning::Backup exceeded '+tier+'% of its 8 MiB cap')
  const name=date+'.bin'
  const prior=await store.list('',{limit:100,sortBy:{column:'name',order:'desc'}})
  if(prior.error)throw Error('Backup listing unavailable')
  const existing=prior.data.map(x=>x.name).filter(n=>/^\d{4}-\d\d-\d\d\.bin$/.test(n)).sort().reverse()
  if(!existing.includes(name)){
    const out=await store.upload(name,sealed,{upsert:false,contentType:'application/octet-stream'})
    if(out.error)throw Error('Snapshot upload failed')
    if(!original.equals(await read(name)))throw Error('Round trip failed')
  } else await read(name)
  const older=existing.filter(n=>n<name)
  if(older.length && date.endsWith('-01'))await read(older[0])
  // Keep seven successful dates. Never remove a previous archive until a new copy is verified.
  if(older.length>6 && (await store.remove(older.slice(6))).error)throw Error('Rotation failed')
  console.log('Private snapshot verified for '+date+'. No live session tokens or logs included.')
}
run().catch(e=>{console.error(e instanceof Error && /^[A-Za-z0-9 ._]+$/.test(e.message) ? e.message : 'Backup validation failed');process.exitCode=1})
