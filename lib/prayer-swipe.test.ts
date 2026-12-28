import { test } from 'node:test'
import assert from 'node:assert/strict'
import { adjacentPrayer, dragOffset, PrayerSwipe } from './prayer-swipe'

const point = (pageX: number, pageY = 0) => ({ pageX, pageY })
const start = () => new PrayerSwipe(point(0), 0)

test('normal swipes and quick flicks advance once, tiny or slow short drags stay put', () => {
  assert.equal(start().finish(point(-88), 500), 1)
  assert.equal(start().finish(point(300), 480), -1)
  assert.equal(start().finish(point(29), 50), -1)
  assert.equal(start().finish(point(29), 300), 0)
  assert.equal(start().finish(point(-16), 20), 0)
  assert.equal(start().finish(point(0), 100), 0)
  assert.ok(dragOffset(-300) >= -64 && dragOffset(-40) < 0)
})
test('vertical scroll, diagonal motion and a drag back to center are ignored', () => {
  const scroll = start()
  assert.equal(scroll.offset(point(-5, 14)), null)
  assert.equal(scroll.finish(point(-180, 50)), 0)
  assert.equal(start().finish(point(81, 69)), 0)
  const drag = start()
  assert.equal(drag.offset(point(86, 3)), 86)
  assert.equal(drag.finish(point(8, 2)), 0)
})
test('one full cycle in either direction, including Friday and its Dhuhr override', () => {
  for (const friday of [false, true]) {
    const rail = [0, friday ? 5 : 1, 2, 3, 4]
    for (let i = 0; i < rail.length; i++) {
      assert.equal(adjacentPrayer(rail[i], 1, friday), rail[(i + 1) % 5])
      assert.equal(adjacentPrayer(rail[i], -1, friday), rail[(i + 4) % 5])
    }
  }
  assert.equal(adjacentPrayer(1, 1, true), 2)
  assert.equal(adjacentPrayer(1, -1, true), 0)
})
