// Run against a populated production build with Playwright WebKit installed.
// With the public reader configured, run npm run build then node scripts/check-offline.mjs.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { webkit, devices } from 'playwright'

const port = '3625'
const site = 'http://127.0.0.1:'+port
const daily = Object.keys(JSON.parse(readFileSync('data/dfw-coordinates.json','utf8')))
const browser = await webkit.launch()
const fixture = process.argv.includes('--fixture') ? ['--import','./scripts/schedule-fixture.mjs'] : []
const server = spawn(process.execPath, [...fixture,'node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',port], {stdio:'inherit'})
try {
  for (let i=0; i<60; i++) {
    if (server.exitCode !== null) throw Error('Could not start the local test server')
    if ((await fetch(site+'/manifest.json').catch(()=>null))?.ok) break
    await delay(250)
  }
  const context = await browser.newContext({ ...devices['iPhone 13'], timezoneId:'America/Chicago' })
  const page = await context.newPage()
  await page.goto(site, { waitUntil:'load', timeout:45000 })
  // Never register the worker in this test. Detect missed startup on a clean profile.
  await page.waitForFunction(() => navigator.serviceWorker?.controller &&
    localStorage.getItem('iqamatime:public-schedules:v1'))
  for (const mode of ['full','blocked']) {
    const isolated = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers:'block' })
    const guest = await isolated.newPage()
    const errors = []
    guest.on('pageerror',error=>errors.push(error.name))
    await guest.addInitScript(mode=>{
      if (mode==='blocked') Object.defineProperty(window,'localStorage',{
        get(){ throw new DOMException('Storage blocked','SecurityError') }
      })
      else Storage.prototype.setItem=()=>{ throw new DOMException('Full','QuotaExceededError') }
    },mode)
    await guest.goto(site)
    const skip=guest.getByRole('button',{name:'Skip',exact:true})
    await skip.click()
    await skip.waitFor({state:'hidden'})
    await guest.getByRole('button',{name:'Nearby masjids'}).waitFor()
    assert.deepEqual(errors,[])
    await isolated.close()
    console.log('Guide dismissed with storage',mode)
  }
  // Stop only this test's server. WebKit's simulated offline mode can bypass the worker.
  const stopped = once(server,'exit')
  assert.ok(server.kill('SIGTERM'))
  await stopped
  await page.reload({ waitUntil:'load' })
  await page.locator('#masjid').waitFor({ state:'visible' })
  const saved = await page.locator('#masjid option').allTextContents()
  for (const name of daily) assert.ok(saved.includes(name), 'Offline schedule missing for '+name)
  assert.match(await page.locator('#status').innerText(), /Saved copy only/)
  assert.ok(await page.locator('#times dd').count() > 0)
  // Only change the disposable profile. A previous day's data must disappear.
  await page.evaluate(() => {
    const key = 'iqamatime:public-schedules:v1'
    const rows = JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key,JSON.stringify(rows.map(row => ({...row,date:'2000-01-01'}))))
    document.dispatchEvent(new Event('visibilitychange'))
  })
  assert.equal(await page.locator('#times dd').count(),0)
  assert.match(await page.locator('#status').innerText(), /No saved schedule/)
  console.log('Offline WebKit reload verified for', daily.length, 'daily masjids. Expired times hidden.')
} finally {
  if (!server.killed) server.kill()
  await browser.close()
}
