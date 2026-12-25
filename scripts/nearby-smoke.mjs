import { createServer } from 'node:http'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import sites from '../data/dfw.json' with { type:'json' }
import locations from '../data/dfw-coordinates.json' with { type:'json' }
import { spawn } from 'node:child_process'
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago'}).format(new Date())
const mosques=sites.filter(s=>locations[s.name]).map(s=>({name:s.name,id:String(s.id),city:s.city,website_url:s.url,active:true}))
const times=mosques.map(m=>({masjid_id:m.id,date:today,fajr:'6:30 AM',dhuhr:'1:45 PM',asr:'3:50 PM',maghrib:'5:34 PM',isha:'7:45 PM',jummah1:'1:15 PM',jummah2:'2:30 PM'}))
const server=createServer((req,res)=>{
  res.writeHead(200,{'content-type':'application/json'})
  res.end(JSON.stringify(req.url.startsWith('/rest/v1/masjids?')?mosques:times))
})
server.listen(4567,'127.0.0.1')
const app=spawn('node',['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3200'],{stdio:'inherit'})
const browser=await chromium.launch()
try {
  const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'America/Chicago',geolocation:{latitude:32.82,longitude:-96.82},permissions:['geolocation']})
  await page.addInitScript(()=>localStorage.setItem('iqamatime:first-visit-guide-complete','true'))
  page.on('pageerror',e=>console.warn('PAGE_ERR',e.message.slice(0,250)))
  for(let n=0;n<30;n++){
    try{await page.goto('http://127.0.0.1:3200');break}
    catch{await new Promise(resolve=>setTimeout(resolve,350))}
  }
  const zip=page.getByLabel('ZIP code')
  await zip.waitFor({timeout:9000})
  const nearby=page.getByRole('button',{name:'Nearby masjids'})
  await page.getByText('Use my location',{exact:true}).click()
  await page.getByText(/Showing 10 nearby/).waitFor({timeout:5000})
  const panel=page.locator('summary').filter({hasText:/Jumu/})
  await panel.click()
  const list=page.locator('details[open] li')
  assert.equal(await list.count(),10)
  const names = await list.locator('a').allTextContents()
  console.log('GEO_OK', names.join(' | '))
  await page.reload()
  await nearby.waitFor({timeout:5500})
  await panel.click()
  assert.deepEqual(await list.locator('a').allTextContents(),names)
  console.log('ONE_TIME_AND_PERSISTENCE_OK')
  await nearby.click()
  await zip.fill('75080')
  await page.getByText('Use ZIP',{exact:true}).click()
  await page.getByText(/Showing 10 nearby/).waitFor({timeout:14000})
  const changed=await list.locator('a').allTextContents()
  assert.equal(changed.length,10)
  assert.notDeepEqual(changed,names)
  console.log('ZIP_OK',changed.join(' | '))
} catch(e){
  console.warn('SMOKE_FAILURE',e.message.slice(0,220))
  for(const c of browser.contexts())for(const p of c.pages())console.log('VISIBLE', (await p.locator('body').innerText()).replace(/\s+/g,' ').slice(0,460))
  process.exitCode=1
} finally {app.kill(); server.close(); await browser.close()}
