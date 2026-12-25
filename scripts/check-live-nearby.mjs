import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import places from '../data/dfw-coordinates.json' with { type: 'json' }

// Use an isolated guest browser. Never change an account's dashboard.
const url = 'https://iqamatime-v2.vercel.app'
const device = { latitude: 32.75, longitude: -97.33 }
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date())
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    timezoneId: 'America/Chicago', viewport: {width: 390, height: 844},
    geolocation: device, permissions: ['geolocation']
  })
  await page.addInitScript(() => localStorage.setItem('iqamatime:first-visit-guide-complete', 'true'))
  await page.goto(url, {waitUntil: 'domcontentloaded'})
  const rows = await (await page.request.get(url + '/api/prayers')).json()
  // Independent spherical cosine ranking. Compare sets because Friday lists may be alphabetical.
  function expected(point) {
    const rad = Math.PI / 180
    const lat = Number(point.latitude) * rad
    const scores = rows.flatMap(row => {
      const t = row.prayer_times
      if (!row.active || t?.date !== today || !places[row.name] || !t.fajr || !(t.dhuhr || t.jummah1) ||
          !t.asr || !t.maghrib || !t.isha) return []
      const [y, x] = places[row.name]
      const score = Math.sin(lat) * Math.sin(y*rad) +
        Math.cos(lat) * Math.cos(y*rad) * Math.cos((Number(point.longitude)-x)*rad)
      return [{ name: row.name, score }]
    })
    return scores.sort((a,b) => b.score-a.score).slice(0,10).map(row => row.name).sort()
  }
  const open = page.getByRole('button', {name:'Nearby masjids'})
  const panel = page.locator('summary').filter({hasText:/Jumu/})
  async function check(point) {
    if (!await page.locator('details[open]').count()) await panel.click()
    const links = page.locator('details[open] li a')
    await links.nth(9).waitFor({timeout:7000})
    const names = (await links.allTextContents()).sort()
    assert.equal(names.length, 10)
    assert.deepEqual(names, expected(point))
    return names
  }
  if (!await page.getByLabel('ZIP code').isVisible()) await open.click({timeout:10000})
  await page.getByLabel('ZIP code').fill('75080')
  const lookup = page.waitForResponse('https://api.zippopotam.us/us/75080', {timeout:15000})
  await page.getByText('Use ZIP', {exact:true}).click()
  const zip = (await (await lookup).json()).places[0]
  await page.getByText(/Showing 10 nearby/).waitFor({timeout:12000})
  const first = await check(zip)
  console.log('LIVE_ZIP_75080', first.join(' | '))
  await page.reload()
  await open.waitFor({ timeout:10000 })
  assert.deepEqual(await check(zip), first)
  console.log('LIVE_PERSISTENCE_OK')
  await open.click()
  await page.getByText('Use my location',{exact:true}).click()
  await page.getByText(/Showing 10 nearby/).waitFor({timeout:12000})
  const second = await check(device)
  assert.notDeepEqual(first,second)
  console.log('LIVE_FORT_WORTH_SIMULATED_GPS', second.join(' | '))
} finally {
  await browser.close()
}
