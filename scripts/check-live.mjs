import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const site = process.env.SITE_URL || 'https://iqamatime-v2.vercel.app'
const today = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Chicago'}).format(new Date())
mkdirSync('audit', {recursive:true})
const browser=await chromium.launch()
try {
  const page=await browser.newPage({timezoneId:'America/Chicago',viewport:{width:390,height:844}})
  await page.addInitScript(()=>localStorage.setItem('iqamatime:first-visit-guide-complete','true'))
  const res=await page.goto(site,{waitUntil:'domcontentloaded',timeout:45000})
  console.log('HOME', res.status(), page.url(), await page.title())
  await page.waitForTimeout(2000)
  await page.screenshot({path:'audit/dashboard.jpg',quality:80})
  console.log('PAGE', (await page.locator('body').innerText()).replace(/\s+/g,' ').slice(0,520))
  if(!res.ok()) throw Error('Homepage HTTP '+res.status())
  const friday=page.locator('summary').filter({hasText:/Jumu/i}).first()
  console.log('NEARBY',await page.getByRole('button',{name:/Nearby masjids|Use ZIP/}).count(),'FRIDAY_PANEL',await friday.count())
  if(await friday.count()){
    await friday.click()
    console.log('FRIDAY_TEXT',(await page.locator('details[open]').first().innerText()).replace(/\s+/g,' ').slice(0,420))
    await page.screenshot({path:'audit/friday.jpg',quality:80})
  }
  const response=await page.request.get(new URL('/api/prayers',site).href)
  if(!response.ok()) throw Error('Prayer API HTTP '+response.status())
  const rows=await response.json()
  if (!Array.isArray(rows)||!rows.length) throw Error('No active masjids')
  const extra=await (await page.request.get(new URL('/api/prayers?schedule=friday-only',site).href)).json()
  const supplemental=extra.filter(row=>row.friday_only)
  const extraCurrent=supplemental.filter(r=>r.prayer_times?.jummah1 && r.prayer_times.date===today)
  console.log('FRIDAY_ONLY',extraCurrent.length,'of',supplemental.length)
  if(extraCurrent.length!==supplemental.length) throw Error('Missing Friday-only times')
  if(supplemental.length){
    await page.locator('summary').filter({hasText:/More Friday prayers/}).click({timeout:9000})
    for(const row of supplemental) {
      const box=page.locator('details details').getByRole('link',{name:row.name,exact:true}).locator('../..')
      const printed=await box.innerText({timeout:4000})
      for(const t of [row.prayer_times.jummah1,row.prayer_times.jummah2,row.prayer_times.jummah3]) if(t&&!printed.includes(t)) throw Error('Unrendered Friday time at '+row.name)
    }
  }
  const bad=[]
  for (const {name,prayer_times:t} of rows) {
    const keys=['fajr','dhuhr','asr','maghrib','isha']
    console.log('LIVE',name,t?.date,[...keys,'jummah1','jummah2','jummah3'].map(k=>t?.[k]||'-').join(','))
    if (t?.date!==today||keys.some(k=>!t[k] && !(k==='dhuhr' && t.jummah1 && new Date(today+'T12:00:00Z').getUTCDay()===5))) bad.push(name)
  }
  console.log('CURRENT',rows.length-bad.length,'of',rows.length,'FRIDAY',rows.filter(m=>m.prayer_times?.jummah1).length)
  if (bad.length) throw Error('Missing or stale times at '+bad.join(', '))
} finally {await browser.close()}
