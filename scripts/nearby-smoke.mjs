import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
const app=spawn('node',['--import','./scripts/schedule-fixture.mjs','node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3200'],{stdio:'inherit'})
const browser=await chromium.launch()
try {
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844},timezoneId:'America/Chicago',geolocation:{latitude:32.82,longitude:-96.82},permissions:['geolocation']})
  await page.addInitScript(()=>localStorage.setItem('iqamatime:first-visit-guide-complete','true'))
  page.on('pageerror',e=>console.warn('PAGE_ERR',e.message.slice(0,250)))
  for(let n=0;n<30;n++){
    try{await page.goto('http://127.0.0.1:3200');break}
    catch{await new Promise(resolve=>setTimeout(resolve,350))}
  }
  await page.context().route('https://api.zippopotam.us/us/75080',route=>route.fulfill({
    status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},
    json:{places:[{latitude:'32.97',longitude:'-96.74'}]}
  }))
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
} finally {app.kill(); await browser.close()}
