// Exercise the packaged UI with touch events. Never use live profile requests.
import { webkit, devices } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve('mobile/dist/phone')
const site =
  process.env.TEST_LIVE === '1' ? 'https://iqamatime-iphone.vercel.app' : 'https://preview.invalid'
const browser = await webkit.launch()
const page = await browser.newPage({
  ...devices['iPhone 13'],
  deviceScaleFactor: 1,
  timezoneId: 'America/Chicago',
  ignoreHTTPSErrors: true,
})
page.setDefaultTimeout(7000)
const failures = []
page.on('pageerror', (e) => {
  failures.push(e.message)
  console.log(e.message.slice(0, 110))
})
const wait = (ms) => page.waitForTimeout(ms)
const t = (label) => page.getByText(label, { exact: true }).filter({ visible: true }).first()
const click = (label) => t(label).click()
const tab = (label) => page.getByRole('tab', { name: label, exact: true }).click()
const snap = async (name) => {
  await wait(330)
  if (process.env.IQ_SHOTS) await page.screenshot({ path: '/tmp/iq-parity-' + name + '.png' })
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2),
  )
  console.log('Checked', name)
}
const rsp = {
  headers: {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'POST,GET,OPTIONS',
  },
  contentType: 'application/json',
}
const feed = process.env.IQ_FIXTURE ? readFileSync(process.env.IQ_FIXTURE) : null
await page.route('**/*', (route) => {
  const req = route.request()
  const url = new URL(req.url())
  if (url.origin === site) {
    if (process.env.TEST_LIVE === '1') return route.continue()
    const path = resolve(root, '.' + url.pathname)
    assert(path.startsWith(root + '/'))
    return route.fulfill({ path })
  }
  if (url.hostname.endsWith('.supabase.co')) {
    if (req.method() === 'OPTIONS') return route.fulfill({ ...rsp, status: 204 })
    const method = url.pathname.split('/').pop()
    const json =
      method === 'login_app_user'
        ? [{ out_user_id: 'qa', out_username: 'fixture', out_session_token: 'test_only' }]
        : method === 'get_private_user_settings'
          ? [{ selected_masjid_ids: [] }]
          : []
    return route.fulfill({ ...rsp, json })
  }
  if (url.hostname.endsWith('.workers.dev') && feed) return route.fulfill({ ...rsp, body: feed })
  if (req.resourceType() === 'image') return route.fulfill({ path: root + '/art/dhuhr.webp' })
  return route.abort()
})
try {
  await page.goto(site + '/preview.html')
  await t('Skip').waitFor()
  await snap('guide')
  assert.ok((await page.getByTestId('guide-image').boundingBox()).width > 200)
  await click('Continue')
  await click('Continue')
  await click('Continue')
  await click('Get started')
  await snap('home')
  await tab('Dhikr')
  await snap('dhikr')
  await click('Morning')
  await snap('morning')
  const first = page.getByTestId('dhikr-morning-ayat-kursi')
  const second = page.getByTestId('dhikr-morning-three-quls')
  await page
    .getByRole('button', { name: /^Ayat al-Kursi.*counter/ })
    .first()
    .tap()
  await wait(1100)
  console.log('Card positions', (await first.boundingBox())?.y, (await second.boundingBox())?.y)
  assert.ok((await second.boundingBox()).y < page.viewportSize().height * 0.46)
  assert.ok(
    (await first.getByTestId('liquid-fill').boundingBox()).height >
      (await first.boundingBox()).height * 0.96,
  )
  await snap('advanced')
  const tap2 = () => second.getByRole('button', { name: /counter,/ }).tap()
  await tap2()
  await wait(550)
  const ratio =
    (await second.getByTestId('liquid-fill').boundingBox()).height /
    (await second.boundingBox()).height
  assert.ok(ratio > 0.29 && ratio < 0.38, 'Expected one third fill. Got ' + ratio)
  await second.getByText('1 / 3', { exact: true }).scrollIntoViewIfNeeded()
  await snap('fill')
  await tap2()
  await tap2()
  await wait(1100)
  assert.ok(
    (await page.getByTestId('dhikr-morning-mulk-lillah').boundingBox()).y <
      page.viewportSize().height * 0.46,
  )
  await click('Read')
  assert.equal(await page.getByTestId('liquid-fill').count(), 0)
  await first.getByRole('button', { name: /^Reset/ }).click()
  await first.getByRole('button', { name: /^Increment/ }).click()
  await first.getByText('1 / 1', { exact: true }).waitFor()
  await click('Counter')
  await first.getByRole('button', { name: /^Reset/ }).click()
  await first.getByRole('button', { name: /counter,/ }).evaluate((el) => el.click())
  await first.getByRole('button', { name: /^Reset/ }).evaluate((el) => el.click())
  const stop = (await second.boundingBox()).y
  await wait(800)
  assert.ok(Math.abs((await second.boundingBox()).y - stop) < 2, 'Reset must cancel queued advance')
  await click('Back')
  await click('Evening')
  const last = page.getByRole('button', { name: /counter,/ }).last()
  await last.scrollIntoViewIfNeeded()
  await last.evaluate((el) => {
    for (let i = 0; i < 105; i++) el.click()
  })
  await wait(700)
  assert.ok(await last.isDisabled())
  assert.ok((await last.boundingBox()).y < page.viewportSize().height)
  await snap('evening')
  await click('Back')
  await click('Post-salah dhikr')
  await click('Suggested Sequence')
  await snap('sequence')
  await click('Start Tasbih')
  await wait(850)
  await snap('tasbih')
  assert.ok(
    (await t('Tasbih set · Part 1 of 3').boundingBox()).y < page.viewportSize().height * 0.48,
  )
  for (let part = 1; part <= 3; part++) {
    await t('Tasbih set · Part ' + part + ' of 3').waitFor()
    const btn = page.getByRole('button', { name: /^Tasbih group/ })
    await btn.tap()
    await btn.evaluate((el) => {
      for (let i = 0; i < 35; i++) el.click()
    })
    await t('33 / 33').waitFor()
    await wait(760)
  }
  await t('✓ All Complete').waitFor()
  await snap('done')
  await click('Reset tasbih counter')
  await t('Tasbih set · Part 1 of 3').waitFor()
  await tab('Progress')
  await t('Fajr').click()
  await t('1 / 5').waitFor()
  await snap('progress')
  await click('Edit week')
  await t('Week completion').scrollIntoViewIfNeeded()
  await snap('week')
  await click('Fajr')
  await t('0 / 5').waitFor()
  await tab('Settings')
  await click('Log in or create a profile')
  await page.getByLabel('Username', { exact: true }).fill('fixture')
  await page.getByLabel('PIN', { exact: true }).fill('1234')
  await click('Sign in')
  await t('@fixture').waitFor()
  await click('Log out')
  await t('Log in or create a profile').waitFor()
  await click('How to use')
  await click('Skip')
  await tab('Updates')
  await click('All masjids')
  await snap('filters')
  await click('Close')
  await snap('updates')
  if (feed) {
    const flyer = JSON.parse(feed).events?.find((e) => e.image_url)
    if (flyer) {
      await page.getByPlaceholder('Search events, speakers or masjids').fill(flyer.title)
      await page
        .getByRole('button', { name: /^View full flyer/ })
        .first()
        .click()
      await snap('flyer')
      await click('Close flyer')
      await t('Close flyer').waitFor({ state: 'hidden' })
    }
    await tab('Home')
    await click('Fajr')
    await click('I prayed at the masjid')
    await click('Undo')
    await t('I prayed at the masjid').waitFor()
    await click('Qibla')
    await snap('qibla')
  }
  assert.deepEqual(failures, [])
  console.log('PASS')
} catch (err) {
  await page.screenshot({ path: '/tmp/iq-parity-fail.png' })
  console.log((await page.locator('body').innerText()).slice(0, 270))
  throw err
} finally {
  await browser.close()
}
