import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import catalog from '../data/dfw.json' with { type: 'json' }

// Public sources only. This job has no database access or application secrets.
mkdirSync('audit', { recursive: true })
const browser = await chromium.launch()
const queue = catalog.filter(s=>[0,4,10,11,14,18,19,26,27,29,30,31,36,37,42,45,46,55,57,59,76,103,109,110,111,113].includes(s.id)).map(s=>[4,30,42].includes(s.id)?{...s,url:s.also[0]}:s)
async function inspect() {
  while (queue.length) {
    const s = queue.shift()
    const page = await browser.newPage({ timezoneId: 'America/Chicago', viewport: { width: 1200, height: 850 } })
    try {
      await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 25000 })
      await page.getByText(/faj[ar]|iqama|khutba/i).first().waitFor({ timeout: 5500 }).catch(() => {})
      await page.waitForTimeout(1500)
      for (const [i, frame] of page.frames().entries()) {
        const body = await frame.locator('body').innerText({timeout: 1800}).catch(() => '')
        const match = body.search(/dhuhr|duhar|dhuhur|zuhr/i)
        if(!i)console.log('NAV',s.id,JSON.stringify(await frame.evaluate(()=>[...document.querySelectorAll('a[href],iframe[src]')].filter(e=>/pray|salah|masjidapps|athanplus|timing|iqama/i.test(e.innerText+' '+(e.src||e.href))).map(e=>(e.src||e.href).split('?')[0]).slice(0,7))))
        if (match < 0 && i) continue
        const lines = body.slice(Math.max(0,match-85),match+720).replace(/\s+/g,' ')
        console.log('SOURCE', s.id, i, frame.url().split('?')[0].slice(0,100), lines)
        writeFileSync('audit/'+s.id+'-'+i+'.txt',body.slice(0,55000))
        if (match >= 0) await frame.getByText(/dhuhr|duhar|dhuhur|zuhr/i).first().evaluate(e=>e.scrollIntoView({block:'center'}),undefined,{timeout:1300}).catch(()=>{})
        await page.screenshot({path:'audit/'+s.id+'-'+i+'.jpg',quality:72,timeout:5000})
      }
      const tab=page.getByText(/Jummah\/Other Prayer/i)
      if (await tab.count()) {
        await tab.first().click({timeout:2500})
        await page.screenshot({path:'audit/'+s.id+'-fri.jpg',quality:75})
        console.log('FRIDAY',s.id,(await page.locator('#jummah').innerText({timeout:1500})).slice(0,400).replace(/\s+/g,' '))
      }
    } catch (err) { console.warn('UNREADABLE',s.id,err.message.split('\n')[0]) }
    finally { await page.close() }
  }
}
async function geocode() {
  const addresses=[{id:55,street:'2604 S Harwood St',city:'Dallas'},{id:28,street:'612 E Sandy Lake Rd',city:''},{id:128,street:'612 E Sandylake Rd',city:'Coppell'},{id:155,street:'2625 S Cesar Chavez',city:'Dallas'}]
  const form=new FormData()
  form.set('benchmark','Public_AR_Current')
  const csv=addresses.map(s=>[s.id,s.street.split(',')[0],s.city.split(' / ')[0],'TX',s.id===28||s.id===128?'75019':'75215'].join(',')).join('\n')
  form.set('addressFile',new Blob([csv+'\n'],{type:'text/csv'}),'masjids.csv')
  const r=await fetch('https://geocoding.geo.census.gov/geocoder/locations/addressbatch',{method:'POST',body:form,signal:AbortSignal.timeout(90000)})
  if(!r.ok) throw Error('Census '+r.status)
  const rows=await r.text()
  writeFileSync('audit/addresses.csv',rows)
  for(const row of rows.split('\n'))console.log('SITEADDR',row.slice(0,235))
}
try {
  await Promise.all([geocode().catch(e=>console.warn(e.message)),inspect(),inspect(),inspect()])
} finally {await browser.close()}
