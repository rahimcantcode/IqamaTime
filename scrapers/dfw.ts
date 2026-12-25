import type { Browser, Page } from 'playwright'
import { launchBrowser } from './browser'
import { parseDFW } from './dfw-parser'
import { ensureMasjid, logScrape, todayDate, upsertPrayerTimes } from './database'
import catalog from '../data/dfw.json'
import coordinates from '../data/dfw-coordinates.json'

const locations: Record<string, number[]> = coordinates
type Source = typeof catalog[number]
const pending = new Set(['hold','directory','inspect','existing'])
export const integrations = catalog.filter(s => !pending.has(s.adapter))

async function localSunset(s: Source, date: string) {
  const coords = locations[s.name]
  if (!coords) return
  const [latitude, longitude] = coords
  const endpoint = 'https://api.aladhan.com/v1/timings/' + date.split('-').reverse().join('-')
  const res = await fetch(endpoint + '?method=2&latitude='+latitude+'&longitude='+longitude,
    {signal: AbortSignal.timeout(9000)})
  if(!res.ok) return
  const data = (await res.json()).data
  const t = data?.timings?.Sunset
  if(data?.date?.gregorian?.date !== date.split('-').reverse().join('-') || !/^\d\d:\d\d$/.test(t)) return
  return 60*Number(t.slice(0,2))+Number(t.slice(3))
}

async function readSchedule(page: Page, s: Source) {
  const res = await page.goto(s.widget ?? s.url, {waitUntil:'domcontentloaded', timeout:32000})
  if(!res?.ok()) throw Error('Prayer page HTTP '+res?.status())
  if (s.adapter==='mohid') {
    const daily = await page.locator('#daily').innerText({timeout:5000})
    const fri = await page.locator('#jummah').textContent({timeout:5000})
    return 'Jummah/Other Prayer '+daily+' '+(fri||'')
  }
  const provider = s.adapter==='athan' ? 'timing.athanplus.com' :
    s.adapter==='masjidapps' ? 'portal.masjidapps.com' :
    s.adapter==='rawdah' ? 'live-app.myrawdah.com' : null
  if(provider) {
    await page.frameLocator('iframe[src*="'+provider+'"]').first().getByText(/fajr/i)
      .first().waitFor({timeout:15000, state:'attached'}).catch(()=>{})
    for (const frame of page.frames()) {
      if (!frame.url().startsWith('https://'+provider+'/')) continue
      const text=await frame.locator('body').innerText({timeout:3500})
      if(provider==='live-app.myrawdah.com' && !/next prayer/i.test(text)) continue
      if(/fajr/i.test(text)) return text
    }
    throw Error('Official widget did not load')
  }
  await page.getByText(/fajr|fajar/i).first().waitFor({state:'attached',timeout:9500}).catch(()=>{})
  await page.waitForFunction(()=>/isha/i.test(document.body.innerText) && /\d:\d\d/.test(document.body.innerText),undefined,{timeout:6500}).catch(()=>{})
  if ([10,11,38,49,74].includes(s.id)) await page.waitForTimeout(2600)
  if(s.id===49) return page.locator('body').evaluate(body=>{
    const copy = body.cloneNode(true) as HTMLElement
    copy.querySelectorAll('script,style,svg,noscript').forEach(el=>el.remove())
    const walk = document.createTreeWalker(copy,NodeFilter.SHOW_TEXT)
    const parts = []
    while (walk.nextNode()) parts.push(walk.currentNode.textContent)
    return parts.join(' ')
  })
  const text = await page.locator('body').innerText({timeout:5000})
  if(s.id===74) {
    await page.goto(s.also![0],{waitUntil:'domcontentloaded',timeout:20000})
    return text+' friday-home '+(await page.locator('body').innerText({timeout:3500})).slice(0,450)
  }
  return text
}

async function runOne(browser: Browser, s: Source) {
  const start=Date.now()
  const date=todayDate()
  const page=await browser.newPage({viewport:{width:1600,height:1000},timezoneId:'America/Chicago'})
  try {
    const [text,sunset]=await Promise.all([readSchedule(page,s),localSunset(s,date).catch(()=>undefined)])
    if(process.env.SCRAPE_DRY_RUN==='1' && [14,28].includes(s.id)) {
      const whole = text.replace(/\s+/g,' ')
      console.log('REVIEW',s.id,whole.match(/.{0,60}(?:Dhuhr|Duhar|Jumu.ah|Jummah|Adhān|Iqama [0-9]).{0,160}/gi)?.slice(0,8).join(' '))
    }
    let times
    for (let attempt=0; ; attempt++) {
      try {
        const html=attempt===0 ? text : await page.locator('body').innerText({timeout:3000})
        times=parseDFW(s.id,html,date,sunset)
        break
      } catch(error) {
        if(attempt || ['mohid','athan','rawdah','unity-gp'].includes(s.adapter)) {
          if(process.env.SCRAPE_DRY_RUN==='1') {
            const sample=text.replace(/\s+/g,' ')
            const pos=Math.max(0,sample.search(/fajr|fajar/i)-48)
            console.warn('SAMPLE',s.id,sample.slice(pos,pos+530))
          }
          throw error
        }
        await page.waitForTimeout(2300)
      }
    }
    if(date!==todayDate()) throw Error('Dallas date changed during refresh')
    if(!times.jummah1) console.warn('Friday service not published for',s.name)
    await ensureMasjid({name:s.name,city:s.city,websiteUrl:s.url})
    await upsertPrayerTimes({...times,date,masjidName:s.name,sourceUrl:s.url})
    await logScrape(s.name,true,Date.now()-start)
  } catch(e) {
    const msg = e instanceof Error ? e.message.split('\n')[0] : 'Unknown error'
    console.warn('DFW_FAILED',s.id,s.name,msg)
    await logScrape(s.name,false,Date.now()-start,msg)
    throw e
  } finally { await page.close().catch(()=>{}) }
}

export async function runDFW() {
  const queue=integrations.filter(s=>!process.env.SCRAPE_ONLY || process.env.SCRAPE_ONLY.split(',').includes('DFW'+s.id))
  const results: {name:string,status:'failed'|'success'}[]=[]
  if(!queue.length) return results
  const browser=await launchBrowser()
  async function worker() {
    while(queue.length) {
      const source=queue.shift()!
      try {
        await runOne(browser,source)
        results.push({name:source.name,status:'success'})
      } catch {
        results.push({name:source.name,status:'failed'})
      }
    }
  }
  try { await Promise.all([worker(),worker(),worker()]) }
  finally {await browser.close()}
  return results
}
