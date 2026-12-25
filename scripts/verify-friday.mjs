import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import {load} from 'cheerio'
const u=readFileSync('scrapers/icr.ts','utf8').match(/const WIDGET_URL = "([^"]+)"/)[1]
const browser=await chromium.launch()
try {
const page=await browser.newPage({timezoneId:'America/Chicago',viewport:{width:1600,height:930}})
const res=await page.request.get(u,{timeout:18000}).catch(()=>null)
if(res?.ok()){
   const $=load(await res.text())
   $('script,style,svg').remove()
   console.log('CMZ', $('body').text().replace(/\s+/g,' ').slice(0,1300))
}
for(const url of ['https://www.southlakemasjid.com/prayer-times','https://icrmasjid.org/prayer-times/','https://lascolinasmasjid.org/','https://www.aubreymasjid.org/prayer-services/jumuah-prayers/','https://www.aubreymasjid.org/','https://makkahmasjid.net/']){
try {
  const r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:20000})
  await page.waitForTimeout(3300)
  console.log('LINKS',url,r.status(),JSON.stringify(await page.evaluate(()=>[...document.querySelectorAll('a[href],iframe[src]')].map(e=>e.href||e.src).filter(x=>/athanplus|masjidapps|salah|maps\.google|maps\.app|google\.com\/maps/.test(x)).slice(0,5))).slice(0,750))
  for (const fr of page.frames()){
    const t=(await fr.locator('body').innerText({timeout:1000}).catch(()=> '')).replace(/\s+/g,' ')
    if(/fajr|jumu|jumma/i.test(t))console.log('TIMES',url,t.match(/.{0,35}(?:fajr|jum|khut).{0,380}/ig)?.slice(0,3).join(' ').slice(0,770))
  }
}catch{console.log('READ_FAIL',url)}
}
} finally{ await browser.close() }