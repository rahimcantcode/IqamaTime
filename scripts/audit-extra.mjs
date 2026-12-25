import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import catalog from '../data/dfw.json' with { type: 'json' }

// Public sources only. This job has no database access or application secrets.
mkdirSync('audit', { recursive: true })
const browser = await chromium.launch()
const queue = [{"id":15,"url":"https://www.ziaulquranmasjid.com/"},{"id":19,"url":"https://www.almuminmosque.org/prayertimes"},{"id":28,"url":"https://iccmasjid.org/"},{"id":31,"url":"https://www.aubreymasjid.org/"},{"id":36,"url":"https://masjidsalahadeen.org/"},{"id":42,"url":"https://makkahmasjid.net/"},{"id":57,"url":"https://lascolinasmasjid.org/"},{"id":100,"url":"https://icrmasjid.org"},{"id":103,"url":"https://sachsemasjid.org/sms-events-calendar/"},{"id":128,"url":"https://iccmasjid.org/contact"},{"id":131,"url":"https://www.aubreymasjid.org/prayer-services/jumuah-prayers/"},{"id":142,"url":"https://makkahmasjid.net/contact/"},{"id":228,"url":"https://prayersconnect.com/mosques/35814-islamic-center-of-coppell-coppell-texas-united-states"},{"id":231,"url":"https://prayersconnect.com/mosques/84091334-islamic-center-of-aubrey-aubrey-texas-united-states"},{"id":242,"url":"https://prayersconnect.com/mosques/95149-makkah-masjid-garland-texas-united-states"},{"id":257,"url":"https://prayersconnect.com/en/mosques/84033672-las-colinas-islamic-center-irving-texas-united-states"}]
async function inspect() {
  while (queue.length) {
    const s = queue.shift()
    const page = await browser.newPage({ timezoneId: 'America/Chicago', viewport: { width: 1600, height: 850 } })
    try {
      await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 25000 })
      await page.getByText(/faj[ar]|iqama|khutba/i).first().waitFor({ timeout: 5500 }).catch(() => {})
      await page.waitForTimeout(4700)
      for (const [i, frame] of page.frames().entries()) {
        const body = await frame.locator('body').innerText({timeout: 1800}).catch(() => '')
        const match = body.search(/dhuhr|duhar|dhuhur|zuhr/i)
        if(!i)console.log('NAV',s.id,JSON.stringify(await frame.evaluate(()=>[...document.querySelectorAll('a[href],iframe[src]')].filter(e=>/pray|salah|masjidapps|athanplus|timing|iqama/i.test(e.innerText+' '+(e.src||e.href))).map(e=>(e.src||e.href).split('?')[0]).slice(0,7))))
        if(!i){
          let assets=await frame.evaluate(()=>({
            maps:[...document.querySelectorAll('a[href],iframe[src]')].map(e=>e.src||e.href).filter(x=>/maps|latitude|styledcalendar|athanplus|masjidapps/i.test(x)).slice(0,5),
            geo:[...document.querySelectorAll('script[type="application/ld+json"]')].map(e=>e.textContent.match(/.{0,4}latitude.{0,90}/i)?.[0]).filter(Boolean).slice(0,2),
            imgs:[...document.images].filter(x=>x.width>320&&x.height>90).map(x=>[x.width,x.height,x.alt.slice(0,36)]).slice(0,7)
          }))
          console.log('ASSETS',s.id,JSON.stringify(assets).slice(0,920))
          if([15,19].includes(s.id)){
            for(const img of await page.locator('img').all()){
              const box=await img.boundingBox()
              if(box && box.width>300 && box.height>100){
                const buf=await img.screenshot({type:'jpeg',quality:88,timeout:2500}).catch(()=>null)
                if(buf && buf.length<420000)console.log('POSTER',s.id,buf.toString('base64'))
              }
            }
          }
        }
        if(i && !/fajr|iqama|jumma|event|salah/i.test(body)) continue
        if(s.id===49||s.id===57||s.id===29) console.log('DOM',s.id, i,await frame.evaluate(()=>{let e=document.body.cloneNode(true);e.querySelectorAll('style,script,noscript,svg').forEach(x=>x.remove());return e.textContent.replace(/\s+/g,' ').match(/.{0,15}fajr.{0,600}/i)?.[0]}))
        if(!i) console.log('EMBED',s.id, await frame.evaluate(()=>[...document.querySelectorAll('iframe[src]')].map(e=>e.src).filter(x=>/masjidapps|athanplus|iqama|masjidbox|prayertime/.test(x)).slice(0,3)))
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
try { await Promise.all([inspect(),inspect(),inspect()])
} finally {await browser.close()}
