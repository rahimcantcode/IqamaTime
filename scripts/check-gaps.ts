import {appendFileSync} from 'node:fs'
import {dallasDate} from '../lib/dallas-date'
import {missingRefresh} from './missing-refresh'

async function run(){
  const date=dallasDate()
  const read=async (suffix:string)=>{
    const res=await fetch('https://iqamatime-v2.vercel.app/api/prayers'+suffix,
      {redirect:'error',signal:AbortSignal.timeout(15000)})
    if(!res.ok)throw Error('Could not verify the live calendar')
    return res.json()
  }
  const [daily,extra]=await Promise.all([read(''),read('?schedule=friday-only')])
  const providers=missingRefresh(daily,extra,date,new Date())
  if(dallasDate()!==date)throw Error('Dallas date changed while reading schedules')
  console.log('Schedules needing a fresh source read:',providers.length)
  if(providers.length && process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT,'only='+providers.join(',')+'\n')
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
