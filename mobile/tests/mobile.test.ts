import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { dallasDate } from '../../lib/dallas-date'
import { makeFeed } from '../../lib/public-feed'
import { roster } from '../../scripts/health'
import { compareRows, services, current, load, primary, restore, site } from '../src/feed'
import { clean, days, toggle, streak } from '../src/history'
import { DHIKR_SECTIONS, DHIKR_DETAIL_CONTENT } from '../../lib/dhikr-data'

const now = new Date('2026-12-27T17:30:00Z')
const date = dallasDate(now)
function fixture() {
  const rows = roster.map((place) => {
    const id = randomUUID()
    const only = place.adapter === 'friday-only'
    return {
      id,
      name: place.name,
      city: place.city,
      created_at: now.toISOString(),
      active: true,
      website_url: 'https://invalid.invalid',
      friday_only: only,
      prayer_times: {
        id: randomUUID(),
        date,
        masjid_id: id,
        source_url: null,
        scraped_at: now.toISOString(),
        fajr: only ? null : '6:00 AM',
        dhuhr: only ? null : '1:30 PM',
        asr: only ? null : '3:45 PM',
        maghrib: only ? null : '5:32 PM',
        isha: only ? null : '7:30 PM',
        jummah1: place.fridayConflict || place.friday === 'First adhan' ? null : '1:00 PM',
        jummah2: null,
        jummah3: null,
        friday_date: date,
      },
    }
  })
  return makeFeed(rows, [], null, now)
}
test('normal startup performs only one public request', async () => {
  const urls: string[] = []
  const data = fixture()
  const s = await load(
    async (url) => {
      urls.push(url)
      return data
    },
    () => now,
  )
  assert.deepEqual(urls, [primary])
  assert.equal(s.data.schedules.length, roster.length)
  assert.equal(s.source, 'feed')
  assert.equal(restore(JSON.stringify(s), now)?.source, 'saved')
})
test('malformed primary uses both origin lists, rejects partial and stale responses', async () => {
  const data = fixture()
  const daily = data.schedules.filter((r) => !r.friday_only)
  const extra = data.schedules.filter((r) => r.friday_only)
  for (const raw of [null, {}, { ...data, date: '2026-12-26' }, { ...data, schedules: daily }]) {
    const result = await load(
      async (url) => (url === primary ? raw : url === site + '/api/prayers' ? daily : extra),
      () => now,
    )
    assert.equal(result.source, 'origin')
    assert.equal(result.data.schedules.length, roster.length)
  }
  await assert.rejects(
    load(
      async (url) => (url === primary ? null : daily),
      () => now,
    ),
  )
  await assert.rejects(
    load(
      async () => {
        throw Error('offline')
      },
      () => now,
    ),
  )
})
test('a new response cannot move a known schedule backwards', async () => {
  const data = fixture()
  const s = await load(
    async () => data,
    () => now,
  )
  data.schedules[0].prayer_times!.scraped_at = new Date(+now - 60000).toISOString()
  await assert.rejects(
    load(
      async (uri) =>
        uri === primary ? data : data.schedules.filter((x) => x.friday_only === uri.includes('?')),
      () => now,
      s,
    ),
  )
})
test('cache cannot cross Dallas midnight or show future data', async () => {
  const s = await load(
    async () => fixture(),
    () => now,
  )
  const saved = JSON.stringify(s)
  const midnight = new Date('2026-12-28T06:00:00Z')
  assert.ok(restore(saved, new Date(+midnight - 1)))
  assert.equal(restore(saved, midnight), null)
  assert.equal(current(s, midnight), null)
  assert.equal(restore(saved, new Date(+now - 60001)), null)
  assert.equal(restore('{oops', now), null)
})
test('Friday-only rows stay out of daily results and disputed or stale services stay hidden', () => {
  const rows = fixture().schedules
  const row = rows.find((r) => r.friday_only)!
  assert.equal(compareRows(rows, 'dhuhr', now).length, rows.filter((r) => !r.friday_only).length)
  assert.equal(compareRows(rows, 'fajr', now)[0].times[0].past, true)
  assert.deepEqual(services(row, 'jummah', now), ['1:00 PM'])
  assert.deepEqual(services({ ...row, friday_conflict: true }, 'jummah', now), [])
  assert.deepEqual(
    services(
      { ...row, prayer_times: { ...row.prayer_times!, friday_date: '2026-12-25' } },
      'jummah',
      now,
    ),
    [],
  )
})
test('local log is bounded, editable for the past week and supports undo', () => {
  const week = days(date, 7)
  let log = toggle({}, week[1], 1, date)
  log = toggle(log, date, 0, date)
  assert.equal(streak(log, date), '2')
  assert.equal(streak(toggle(log, date, 0, date), date), '1')
  assert.deepEqual(clean({ '2026-12-01': 40, '2020-06-01': 3, foo: 1 }, date), {})
  assert.throws(() => toggle(log, '2026-12-28', 1, date))
  assert.throws(() => toggle(log, date, 7, date))
})
test('each non-daily dhikr entry opens a reading', () => {
  for (const card of DHIKR_SECTIONS.flatMap((section) => section.cards)) {
    if (['morning', 'evening'].includes(card.id)) continue
    const detail = DHIKR_DETAIL_CONTENT[card.id]
    assert.ok(detail?.items.length || detail?.tasbihGroup?.length, card.id)
  }
})
