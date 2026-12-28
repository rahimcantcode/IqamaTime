import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pageSlots, prayerPages, settledSlot, isPageTrack } from '../src/paging'
import { adjacentPrayer } from '../../lib/prayer-swipe'

test('pages wrap through Fajr and Isha in either direction, including Friday and Dhuhr', () => {
  const slots = pageSlots(5, true)
  for (const friday of [false, true]) {
    for (const from of friday ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4]) {
      const pages = prayerPages(friday, from)
      const current = pages.indexOf(from) + 1
      for (const step of [-1, 1] as const) {
        const destination = pages[slots[current + step]]
        assert.equal(destination, adjacentPrayer(from, step, friday))
        const next = prayerPages(friday, destination)
        assert.equal(next[slots[next.indexOf(destination) + 1]], destination)
      }
    }
  }
})

test('an interrupted drag, overscroll or invalid layout cannot change selection', () => {
  for (const width of [320, 375, 393, 430, 440]) {
    for (const x of [-32, width * 2.25, width * 2.6, width * 6.1, 7 * width, Infinity, NaN]) {
      assert.equal(settledSlot(x, width, 7), null)
    }
    assert.equal(settledSlot(0, 0, 7), null)
    assert.equal(settledSlot(width * 6 - 0.33, width, 7), 6)
    assert.equal(settledSlot(width * 3 + 0.33, width, 7), 3)
  }
})

test('the four onboarding pages stop at the ends', () => {
  assert.deepEqual(pageSlots(4, false), [0, 1, 2, 3])
  assert.equal(settledSlot(4 * 390, 390, 4), null)
})

test('startup, pull-to-refresh and nested vertical scrolls cannot select a mirror page', () => {
  for (const width of [320, 375, 393, 440]) {
    assert.equal(isPageTrack(0, width, 7), false)
    assert.equal(isPageTrack(width, width, 7), false)
    assert.equal(isPageTrack(width * 7, width, 7), true)
    assert.equal(isPageTrack(width * 4, width, 4), true)
  }
})
