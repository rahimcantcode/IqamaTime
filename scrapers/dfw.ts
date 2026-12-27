import { transientSourceFailure, type RefreshResult } from './retry'
import { wylieCalendar, wylieHomepage } from './wylie-calendar'
import { createHash } from 'node:crypto'
import { posterTimes } from './poster-times'
import type { Browser, Page } from 'playwright'
import { launchBrowser } from './browser'
import { nextFriday } from '../lib/friday'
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

async function readSchedule(page: Page, s: Source, homepage = false) {
  if(s.adapter==='wylie') {
    const response=await page.request.get(s.url,{timeout:20000})
    if(!response.ok()) throw Error('Prayer page HTTP '+response.status())
    return wylieHomepage(await response.text())
  }
  const embedded = s.adapter==='sufaraa'
  const res = await page.goto(homepage || embedded ? s.url : s.widget ?? s.url, {waitUntil:'domcontentloaded', timeout:32000})
  if(!res?.ok()) throw Error('Prayer page HTTP '+res?.status())
  if (s.adapter === 'masjid-al-islam') {
    // The official timetable renders after the Dallas adhan request finishes.
    return page.locator('#prayer-table table').innerText({timeout:16000})
  }
  if(embedded) {
    // Both addresses share a page. Require the city immediately above the chosen frame.
    const frame = page.locator('iframe[src^="'+s.widget+'"]')
    const heading = await frame.locator('xpath=preceding::*[self::h1 or self::h2 or self::h3 or self::h4 or self::h5 or self::h6][1]').innerText({timeout:5000})
    if(heading.trim().toLowerCase()!==(s.city+' Prayer Timings').toLowerCase()) throw Error('Sufaraa campus mismatch')
    const body = frame.contentFrame().locator('body')
    await body.getByText(/isha/i).first().waitFor({state:'visible',timeout:16000})
    await body.getByText(/\d{1,2} [a-z]{3}/i).first().waitFor({state:'visible',timeout:9000})
    const grid = await body.innerText()
    return (await page.locator('body').innerText())+' '+grid
  }
  if(s.adapter==='bic') {
    await page.waitForTimeout(4500)
    const labels=await page.locator('body').innerText()
    for(const frame of page.frames()){
      if(frame===page.mainFrame()) continue
      const t=await frame.locator('body').innerText({timeout:1400}).catch(()=>'')
      if(t.includes('Wylie, Texas') && /maghrib/i.test(t)) return labels+' '+t
    }
    throw Error('Wylie prayer widget did not load')
  }
  if(s.adapter==='faithful') {
    await page.waitForFunction(()=>{
      const t=document.body.innerText
      return /fajr/i.test(t) && /isha/i.test(t) && (t.match(/\d+:\d\d\s*[ap]m/ig)?.length ?? 0)>=9
    },undefined,{timeout:18000})
    return page.locator('body').innerText({timeout:3000})
  }
  if (s.adapter==='poster') {
    await page.waitForTimeout(4300)
    for(const img of await page.locator('img').all()){
      const box=await img.boundingBox()
      if(!box || box.width<480 || box.height<310 || box.width>780) continue
      const buf=await img.screenshot({type:'png',timeout:5000})
      if(createHash('sha256').update(buf).digest('hex')===s.imageHash) return 'reviewed'
    }
    throw Error('Timetable image missing or changed. Needs a new visual review.')
  }
  if(s.adapter==='keller') {
    // The header has times before the dated monthly calendar has loaded.
    const heading=new Date(todayDate()+'T12:00:00Z').toLocaleDateString('en-US',{
      timeZone:'UTC',month:'long',day:'numeric',year:'numeric'
    })
    await page.waitForFunction(label=>{
      const text=document.body.innerText.replace(/\s+/g,' ')
      const start=text.indexOf(label)
      if(start<0)return false
      const day=text.slice(start+label.length).split(/[A-Za-z]+ \d{1,2}, 20\d\d/)[0]
      return (day.match(/\d{1,2}:\d{2}\s*[ap]m/ig)?.length??0)>=11
    },heading,{timeout:15000})
    return page.locator('body').innerText({timeout:4500})
  }
  if (s.adapter==='mohid') {
    const daily = await page.locator('#daily').innerText({timeout:5000})
    const fri = await page.locator('#jummah').textContent({timeout:5000})
    return 'Jummah/Other Prayer '+daily+' '+(fri||'')
  }
  const provider = s.adapter==='athan' ? 'timing.athanplus.com' :
    s.adapter==='rawdah' ? 'live-app.myrawdah.com' : null
  if(provider) {
    const root = page.url().startsWith('https://'+provider+'/') ? page :
      page.frameLocator('iframe[src*="'+provider+'"]').first()
    await root.getByText(/fajr/i).first().waitFor({timeout:15000, state:'attached'}).catch(()=>{})
    for (const frame of page.frames()) {
      if (!frame.url().startsWith('https://'+provider+'/')) continue
      const text=await frame.locator('body').innerText({timeout:3500})
      if(provider==='live-app.myrawdah.com' && !/next prayer/i.test(text)) continue
      if(/fajr/i.test(text)) return text
    }
    throw Error('Official widget did not load')
  }
  if(s.adapter==='friday-only') {
    if(s.id===4) return (await page.locator('#jummah').textContent({timeout:5000})) ?? ''
    if(s.id===29) {
      const target = nextFriday(todayDate())
      const events = page.locator('td[data-dow="5"] li').filter({hasText:/jummah khutba/i})
      await events.first().waitFor({state:'attached',timeout:12000})
      const readEntries = () => events.evaluateAll(list => list.map(e=>({
        day: e.closest('ul')?.getAttribute('aria-labelledby')?.slice(-8),
        classes: e.className, time:e.querySelector('.time')?.firstChild?.textContent?.trim()
      })))
      const matchDay = async () => (await readEntries()).filter(e=>e.day===target.replaceAll('-','') || e.classes.split(' ').includes('d'+target.replaceAll('-','')))
      let matching = await matchDay()
      if (!matching.length && target.slice(0,7) !== todayDate().slice(0,7)) {
        const next = page.getByRole('link',{name:/next month/i}).or(page.getByRole('button',{name:/next month/i})).first()
        if (await next.isVisible()) {
          await next.click({timeout:4500})
          await page.locator('td[data-dow="5"] li.d'+target.replaceAll('-','')).first().waitFor({state:'attached',timeout:6500}).catch(()=>{})
          matching = await matchDay()
        }
      }
      return matching.map(e=>'Denton '+target+' khutbah '+e.time).join(' ')
    }
    await page.getByText(s.id===46 ? /all year/i : /jummah|jumu.ah/i).first().waitFor({state:'attached',timeout:12000})
    return page.locator('body').innerText({timeout:3500})
  }
  await page.getByText(/fajr|fajar/i).first().waitFor({state:'attached',timeout:9500}).catch(()=>{})
  await page.waitForFunction(()=>/isha/i.test(document.body.innerText) && /\d:\d\d/.test(document.body.innerText),undefined,{timeout:6500}).catch(()=>{})
  if ([10,11,28,31,38,57,74].includes(s.id)) await page.waitForTimeout(2600)
  const text = await page.locator('body').innerText({timeout:5000})
  if(s.id===31) {
    const fri = await page.goto(s.url,{waitUntil:'domcontentloaded',timeout:23000})
    if(!fri?.ok()) throw Error('Aubrey Friday page unavailable')
    return text+' '+await page.locator('body').innerText({timeout:3500})
  }
  if(s.id===74) {
    await page.goto(s.also![0],{waitUntil:'domcontentloaded',timeout:20000})
    return text+' friday-home '+(await page.locator('body').innerText({timeout:3500})).slice(0,450)
  }
  return text
}

async function readWithRetry(page: Page, source: Source) {
  try {
    return await readSchedule(page,source)
  } catch (error) {
    // Retry one transient network failure. Respect explicit access and rate limits.
    if (!(error instanceof Error) || !/widget did not load|Timeout|net::ERR_(?:CONNECTION_RESET|TIMED_OUT|NETWORK_CHANGED)|Prayer page HTTP 50[234]/.test(error.message)) throw error
    console.warn('Retrying schedule after transient error', source.name)
    await page.waitForTimeout(3000)
    // A masjid may change its embed URL. Check the official page on a temporary failure.
    return readSchedule(page,source,source.adapter === 'athan' && !!source.widget)
  }
}

async function runOne(browser: Browser, s: Source) {
  const start=Date.now()
  const date=todayDate()
  const page=await browser.newPage({viewport:{width:1600,height:1000},timezoneId:'America/Chicago'})
  try {
    let sourceUrl=s.url
    const [text,sunset]=await Promise.all([
      readWithRetry(page,s).catch(error=>{
        if(!['wylie','faithful'].includes(s.adapter) || /HTTP 4\d\d/.test(String(error))) throw error
        console.warn('Trying alternate published layout',s.name)
        return ''
      }),
      localSunset(s,date).catch(()=>undefined),
    ])
    let times
    if(s.adapter==='wylie') {
      try {
        times=parseDFW(s.id,text,date,sunset)
      } catch {
        sourceUrl=s.also![0]
        const alternate=await page.request.get(sourceUrl,{timeout:20000})
        if(!alternate.ok()) throw Error('Wylie calendar HTTP '+alternate.status())
        times=parseDFW(s.id,wylieCalendar(await alternate.text(),date),date,sunset)
      }
    } else if (s.adapter === 'masjid-al-islam') {
      // Only accept the table, never unrelated times from the page body on retry.
      times = parseDFW(s.id, text, date, sunset)
    } else if(s.adapter==='faithful') {
      try {
        times=parseDFW(s.id,text,date,sunset)
      } catch {
        const alt=await page.goto(s.url,{waitUntil:'domcontentloaded',timeout:25000})
        if(!alt?.ok()) throw Error('IATC prayer page unavailable')
        await page.waitForTimeout(6500)
        const frame=page.frames().find(f=>f.url().split('?')[0]===s.widget)
        if(!frame) throw Error('IATC prayer widget unavailable')
        times=parseDFW(s.id,await frame.locator('body').innerText({timeout:3500}),date,sunset)
      }
    } else for (let attempt=0; ; attempt++) {
      try {
        const html=attempt===0 ? text : s.adapter==='sufaraa' ? await readSchedule(page,s) : await page.locator('body').innerText({timeout:3000})
        times=s.adapter==='poster' ? posterTimes(s.id,date,sunset) : parseDFW(s.id,html,date,sunset)
        break
      } catch(error) {
        if(attempt===1 && /Incomplete prayer schedule/.test(String(error)) && !['mohid','bic','athan','rawdah','unity-gp','poster','aubrey','friday-only'].includes(s.adapter)) {
          await page.waitForTimeout(4000)
          await readSchedule(page,s)
          continue
        }
        if(attempt || ['mohid','bic','athan','rawdah','unity-gp','poster','aubrey','friday-only'].includes(s.adapter)) {
          throw error
        }
        await page.waitForTimeout(2300)
      }
    }
    if(date!==todayDate()) throw Error('Dallas date changed during refresh')
    // First adhan is not a service. Never put it into a service column, including on older clients.
    if(s.friday==='First adhan') times={...times,jummah1:null,jummah2:null,jummah3:null}
    if(s.fridayConflict) {
      console.warn('Friday schedule withheld pending source agreement', s.name)
      times = {...times, jummah1:null, jummah2:null, jummah3:null}
    }
    if(!times.jummah1 && !s.fridayConflict && s.friday!=='First adhan' && s.id!==40) console.warn('Friday service not published for',s.name)
    await ensureMasjid({name:s.name,city:s.city,websiteUrl:s.url})
    await upsertPrayerTimes({...times,date,masjidName:s.name,sourceUrl})
    await logScrape(s.name,true,Date.now()-start)
  } catch(e) {
    const msg = e instanceof Error ? e.message.split('\n')[0] : 'Unknown error'
    console.warn('DFW_FAILED',s.id,s.name,msg)
    await logScrape(s.name,false,Date.now()-start,msg)
    throw e
  } finally { await page.close().catch(()=>{}) }
}

export async function runDFW(only=process.env.SCRAPE_ONLY?.split(',')) {
  const queue=integrations.filter(s=>!only || only.includes('DFW'+s.id))
  const results: RefreshResult[]=[]
  if(!queue.length) return results
  const browser=await launchBrowser()
  async function worker() {
    while(queue.length) {
      const source=queue.shift()!
      try {
        await runOne(browser,source)
        results.push({name:source.name,status:'success'})
      } catch (error) {
        results.push({name:source.name,status:'failed',retryKey:transientSourceFailure(error) ? 'DFW'+source.id : undefined})
      }
    }
  }
  try { await Promise.all([worker(),worker(),worker()]) }
  finally {await browser.close()}
  return results
}
