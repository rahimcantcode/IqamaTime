import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calendarWeek, score } from '../src/history'
import {
  deleteOwnProfile,
  authenticate,
  loadAccount,
  updatePrayer,
  updateFavorites,
} from '../src/profile'
import { MORNING_ADHKAR_DETAIL, EVENING_ADHKAR_DETAIL } from '../../lib/morning-evening-adhkar'
import { POST_SALAH_DHIKR_DETAIL } from '../../lib/post-salah-dhikr'
import { DHIKR_DETAIL_CONTENT } from '../../lib/dhikr-data'

test('all collections preserve unique cards, colors, counts and the shared Tasbih sequence', () => {
  for (const detail of [
    ...Object.values(DHIKR_DETAIL_CONTENT),
    MORNING_ADHKAR_DETAIL,
    EVENING_ADHKAR_DETAIL,
    POST_SALAH_DHIKR_DETAIL,
  ]) {
    const items = [...detail.items, ...(detail.tasbihGroup ?? [])]
    assert.equal(new Set(items.map((item) => item.id)).size, items.length)
    for (const item of items) {
      assert.ok(item.targetCount >= 1 && Number.isInteger(item.targetCount))
      assert.match(item.accent, /^#[0-9a-f]{6}$/i)
    }
  }
  assert.deepEqual(
    POST_SALAH_DHIKR_DETAIL.tasbihGroup?.map((i) => i.targetCount),
    [33, 33, 33],
  )
})
test('calendar week spans years, stays Monday through Sunday and counts five prayers', () => {
  assert.deepEqual(calendarWeek('2027-01-01'), [
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
    '2027-01-03',
  ])
  assert.equal(score(31), 5)
  assert.equal(score(17), 2)
  assert.equal(score(0), 0)
})
test('profile reads and writes use session-scoped RPCs including Friday undo', async (t) => {
  const bodies = new Map()
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    const method = url.split('/').pop()!
    const input = JSON.parse(String(options.body))
    assert.equal(options.credentials, 'omit')
    assert.equal(options.redirect, 'error')
    assert.equal(options.method, 'POST')
    assert.ok(!url.includes('fixture_token'))
    bodies.set(method, input)
    if (method === 'login_app_user') {
      assert.deepEqual(input, { p_username: 'sample', p_pin_hash: 'fixture_digest' })
      return Response.json([
        { out_user_id: 'test', out_username: 'sample', out_session_token: 'fixture_token' },
      ])
    }
    assert.equal(input.p_session_token, 'fixture_token')
    assert.equal(input.p_user_id, 'test')
    if (method === 'get_private_user_settings')
      return Response.json([{ selected_masjid_ids: ['first'] }])
    if (method === 'get_private_prayer_checkins')
      return Response.json([
        { prayer_date: '2026-12-25', prayer: 'jummah' },
        { prayer_date: '2026-12-25', prayer: 'fajr' },
      ])
    return new Response(null, { status: 204 })
  })
  await assert.rejects(authenticate('sample', 'ab', false, async () => 'bad'))
  assert.equal(bodies.size, 0)
  const session = await authenticate('Sample', '1234', false, async (val) => {
    assert.equal(val, 'sample:1234')
    return 'fixture_digest'
  })
  const a = await loadAccount(session, '2026-12-27')
  assert.deepEqual(a.ids, ['first'])
  assert.equal(score(a.history['2026-12-25']), 2)
  await updatePrayer(a, '2026-12-25', 1, false)
  assert.equal(bodies.get('delete_private_prayer_checkin').p_prayer, 'jummah')
  await updatePrayer(a, '2026-12-27', 4, true)
  assert.equal(bodies.get('save_private_prayer_checkin_v2').p_prayer, 'isha')
  await updateFavorites(session, [])
  assert.deepEqual(bodies.get('save_private_user_settings').p_selected_masjid_ids, [])
  await assert.rejects(updatePrayer(a, '2026-12-28', 0, true))
})

test('profile deletion requires a PIN and a positive server acknowledgement', async (t) => {
  const session = { username: 'sample', userId: 'fixture', sessionToken: 'token' }
  let requests = 0
  t.mock.method(globalThis, 'fetch', async (url: string, opts: RequestInit) => {
    requests++
    assert.equal(url.split('/').pop(), 'delete_own_profile')
    assert.deepEqual(JSON.parse(String(opts.body)), {
      p_user_id: 'fixture',
      p_session_token: 'token',
      p_pin_hash: 'digest',
    })
    return Response.json([false, {}, true][requests - 1])
  })
  const digest = async (value: string) => {
    assert.equal(value, 'sample:1234')
    return 'digest'
  }
  await assert.rejects(deleteOwnProfile(session, '', digest))
  assert.equal(requests, 0)
  await assert.rejects(deleteOwnProfile(session, '1234', digest))
  await assert.rejects(deleteOwnProfile(session, '1234', digest))
  await deleteOwnProfile(session, '1234', digest)
  assert.equal(requests, 3)
})
