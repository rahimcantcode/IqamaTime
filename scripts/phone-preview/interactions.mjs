// Exercise the packaged UI with touch events. Never use live profile requests.
import { webkit, devices } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import library from '../../lib/dhikr-data.ts'
import daily from '../../lib/morning-evening-adhkar.ts'
import salah from '../../lib/post-salah-dhikr.ts'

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
let deletions = 0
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
  if (url.hostname === 'api.zippopotam.us')
    return route.fulfill({ ...rsp, json: { places: [{ latitude: '32.90', longitude: '-96.75' }] } })
  if (url.hostname.endsWith('.supabase.co')) {
    if (req.method() === 'OPTIONS') return route.fulfill({ ...rsp, status: 204 })
    const method = url.pathname.split('/').pop()
    if (method === 'delete_own_profile') {
      const body = req.postDataJSON()
      assert.equal(body.p_user_id, 'qa')
      assert.equal(body.p_session_token, 'test_only')
      assert.match(body.p_pin_hash, /^[a-f0-9]{64}$/)
      return route.fulfill({ ...rsp, json: ++deletions === 2 })
    }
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
async function verifyLibrary() {
  const details = {
    ...library.DHIKR_DETAIL_CONTENT,
    'post-salah': salah.POST_SALAH_DHIKR_DETAIL,
    morning: daily.MORNING_ADHKAR_DETAIL,
    evening: daily.EVENING_ADHKAR_DETAIL,
  }
  const cards = [library.DHIKR_HERO_CARD, ...library.DHIKR_SECTIONS.flatMap((s) => s.cards)]
  await page.setViewportSize({ width: 375, height: 667 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let n = 0

  await tab('Dhikr')
  for (const c of cards) {
    const d = details[c.id]
    await click(
      { 'post-salah': 'Post-salah dhikr', morning: 'Morning', evening: 'Evening' }[c.id] ?? c.title,
    )
    await t('Counter').waitFor()
    await click('Read')
    await wait(200)
    const expected = d.items.concat(d.tasbihGroup || [])
    const present = await page.locator('[data-testid^="dhikr-"]').evaluateAll((els) =>
      els.map((e) => ({
        id: e.dataset.testid,
        text: e.innerText,
        overflow: e.scrollWidth - e.clientWidth,
        controls: [...e.querySelectorAll('[aria-label]')].map((x) => x.getAttribute('aria-label')),
      })),
    )
    assert.equal(present.length, expected.length, c.id)
    const normalize = (s) => s.replace(/\s+/gu, ' ').trim()
    for (const item of expected) {
      const p = present.find((x) => x.id === 'dhikr-' + item.id)
      assert.ok(p, item.id)
      assert.ok(p.overflow < 3, item.id + ' overflow')
      for (const field of ['arabic', 'transliteration', 'translation']) {
        if (!item[field]) continue
        assert.ok(normalize(p.text).includes(normalize(item[field])), item.id + ' ' + field)
      }
      assert.ok(p.text.includes('0 / ' + item.targetCount), item.id + ' count')
      assert.ok(
        p.controls.some((l) => l.startsWith('Increment ')) &&
          p.controls.some((l) => l.startsWith('Reset ')),
      )
      n++
    }
    console.log('Checked', c.id, expected.length)
    await click('Back')
  }
  assert.deepEqual(failures, [])
  console.log('Verified collections and entries', cards.length, n)
}
try {
  await page.goto(site + '/preview.html')
  await t('Skip').waitFor()
  await snap('guide')
  assert.ok((await page.getByTestId('guide-image').boundingBox()).width > 200)
  for (const title of ['See another prayer', 'Choose your masjids', 'After your prayer']) {
    await click('Continue')
    await page.getByRole('heading', { name: title, exact: true }).waitFor()
    assert.equal(await page.getByText(/Expo Go|Home Screen|Open website/).count(), 0)
    await snap('guide-' + title.split(' ')[0])
  }
  await click('Get started')
  if (await t('Find 10 nearby masjids').count()) await click('Close')
  const find = page.getByRole('button', { name: 'Find Qibla', exact: true })
  const closeQibla = page.getByRole('button', { name: 'Close Qibla direction', exact: true })
  const size = page.viewportSize()
  for (const width of [320, 375, 440, size.width]) {
    await page.setViewportSize({ width, height: width === 440 ? 956 : size.height })
    await snap('home-' + width)
    const rect = await find.boundingBox()
    const hijri = await page.getByTestId('hijri-date').boundingBox()
    assert.ok(Math.abs(rect.x + rect.width / 2 - width / 2) < 2 && rect.height >= 44)
    assert.ok(rect.y > hijri.y + hijri.height && rect.y - hijri.y - hijri.height <= 10)
    if (feed) {
      const rail = await page.getByRole('button', { name: /^Fajr adhan/ }).boundingBox()
      assert.ok(rail.y > rect.y + rect.height && rail.y - rect.y - rect.height < 16)
      assert.equal(await page.getByRole('button', { name: 'Qibla', exact: true }).count(), 0)
      assert.ok((await t('Nearby masjids').boundingBox()).y > rail.y)
      assert.ok((await t('Map').boundingBox()).y > rail.y)
    }
  }
  if (feed) {
    const prayers = page
      .getByRole('button', { name: / (adhan|service) / })
      .filter({ has: page.getByTestId('masjid-pattern') })
    assert.equal(await prayers.count(), 5)
    const original = (
      await prayers.evaluateAll((items) => items.map((i) => i.getAttribute('aria-pressed')))
    ).indexOf('true')
    assert.ok(original >= 0)
    for (const i of [0, 1, 2, 3, 4, original]) {
      await prayers.nth(i).tap()
      await prayers.nth(i).and(page.locator('[aria-pressed="true"]')).waitFor()
      assert.equal(await prayers.nth(i).getAttribute('aria-pressed'), 'true')
      assert.equal(
        await page
          .locator('[aria-pressed="true"]')
          .filter({ has: page.getByTestId('masjid-pattern') })
          .count(),
        1,
      )
    }
    console.log('Checked all five patterned prayer buttons and active state')
  }
  await find.tap()
  await t('Qibla direction').waitFor()
  await snap('qibla')
  await closeQibla.tap()
  await t('Qibla direction').waitFor({ state: 'hidden' })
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
  await click('Log in or create a profile')
  await page.getByLabel('Username', { exact: true }).fill('fixture')
  await page.getByLabel('PIN', { exact: true }).fill('1234')
  await click('Sign in')
  await click('Delete profile')
  await click('Keep my profile')
  assert.equal(deletions, 0)
  await click('Delete profile')
  const pin = page.getByLabel('Confirm profile PIN')
  await pin.fill('1111')
  await click('Permanently delete profile')
  await page
    .getByText(/Could not confirm deletion/)
    .first()
    .waitFor()
  await t('@fixture').waitFor()
  await pin.fill('1234')
  await click('Permanently delete profile')
  await t('Log in or create a profile').waitFor()
  assert.equal(deletions, 2)
  await t('Privacy policy').waitFor()
  await t('Help and support').waitFor()
  console.log('Checked cancellation, rejected PIN, deletion and guest return with test responses')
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
    await click('DFW Masjids')
    const firstMasjid = page.getByRole('checkbox').first()
    assert.equal(await firstMasjid.isChecked(), false)
    await firstMasjid.click()
    await t('1 favorite').waitFor()
    assert.equal(await firstMasjid.isChecked(), true)
    await click('Clear')
    await t('Showing all masjids. Tap one to save your first favorite.').waitFor()
    await page.getByRole('button', { name: 'Close Select masjids' }).click()
    await click('Nearby masjids')
    await page.getByLabel('DFW ZIP code').fill('75230')
    await click('Use ZIP')
    const schedules = page.getByRole('button', { name: /^Schedule for / })
    await t('Showing 10 nearby masjids with current times.').waitFor()
    assert.equal(await schedules.count(), 10)
    const dismiss = () => page.getByRole('button', { name: 'Close Select masjids' }).click()
    await click('DFW Masjids')
    await t('10 favorites').waitFor()
    await click('Show all')
    await dismiss()
    assert.equal(
      await schedules.count(),
      JSON.parse(feed).schedules.filter((r) => !r.friday_only).length,
    )
    await click('DFW Masjids')
    await click('Favorites')
    await dismiss()
    assert.equal(await schedules.count(), 10)
    await click('Map')
    await page.getByPlaceholder('Search masjid or city').fill('east plano islamic')
    const results = page.getByRole('button', { name: /^Explore / })
    assert.equal(await results.count(), 1)
    await results.first().click()
    await t('Directions in Maps').waitFor()
    await snap('schedule')
    await click('Back')
    await page.getByRole('button', { name: /^Fajr adhan/ }).click()
    await click('I prayed at the masjid')
    await click('Undo')
    await t('I prayed at the masjid').waitFor()
    await click('Tasbih')
    await t('Start Tasbih').waitFor()
    await click('Back')
    await t('Fajr iqama').waitFor()
    await schedules.first().evaluate((el) => {
      const x = el.getBoundingClientRect().left + 90
      const dispatch = (kind, a) => {
        const ev = new Event(kind, { bubbles: true, cancelable: true })
        const touch = { identifier: 1, pageX: a, pageY: 300, target: el }
        Object.defineProperties(ev, {
          touches: { value: kind === 'touchend' ? [] : [touch] },
          changedTouches: { value: [touch] },
        })
        el.dispatchEvent(ev)
      }
      dispatch('touchstart', x)
      dispatch('touchmove', x - 80)
      dispatch('touchend', x - 96)
    })

    await page
      .getByText(/^(Dhuhr iqama|Friday services)$/)
      .first()
      .waitFor()
    await snap('swipe')
    const fridayButton = page.getByRole('button', { name: /^Jumu’ah · / })
    await fridayButton.click()
    if (JSON.parse(feed).schedules.some((x) => x.friday_only)) {
      await page
        .getByText(/More Friday prayers/)
        .first()
        .click()
      await page
        .getByText(/Hide Friday prayers/)
        .first()
        .waitFor()
      await snap('friday')
    }
    await fridayButton.click()
    await find.click()
    await t('Qibla direction').waitFor()
    await closeQibla.click()
    await page
      .getByText(/^(Dhuhr iqama|Friday services)$/)
      .first()
      .waitFor()
    assert.equal(await schedules.count(), 10)
  }
  await verifyLibrary()
  // In the isolated test context, simulate an unreadable local record.
  await page.evaluate(() => localStorage.setItem('iqama.favorites.v1', 'unreadable'))
  await page.reload()
  await t('Retry saved data').waitFor()
  await tab('Dhikr')
  await click('Morning')
  await t('Counter').waitFor()
  assert.equal(await page.evaluate(() => localStorage.getItem('iqama.favorites.v1')), 'unreadable')
  await page.evaluate(() => localStorage.removeItem('iqama.favorites.v1'))
  await click('Retry saved data')
  await t('Retry saved data').waitFor({ state: 'hidden' })
  await tab('Settings')
  await page.getByRole('button', { name: 'Log in or create a profile' }).click()
  await click('Cancel')
  console.log('Checked storage recovery without overwriting data')
  assert.deepEqual(failures, [])
  console.log('PASS')
} catch (err) {
  await page.screenshot({ path: '/tmp/iq-parity-fail.png' })
  console.log((await page.locator('body').innerText()).slice(0, 270))
  throw err
} finally {
  await browser.close()
}
