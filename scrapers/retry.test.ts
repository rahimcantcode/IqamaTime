import assert from 'node:assert/strict'
import test from 'node:test'
import { retrySelection, transientSourceFailure } from './retry'
import { parseSachseDay } from './sms'

test('Sachse accepts a minified JSON widget but never executes script or guesses missing rows', () => {
  const json = JSON.stringify({prayerTimes: [{fajr: {iqamahTime: '6:00 AM'}}]})
  for (const end of [';\n', ';next()', '</script>']) {
    assert.equal(parseSachseDay('var mn = ' + json + end).fajr?.iqamahTime, '6:00 AM')
  }
  assert.throws(() => parseSachseDay('var mn = {"prayerTimes":[]};'), /missing/)
  assert.throws(() => parseSachseDay('var mn = load();'), /not found/)
  assert.equal(transientSourceFailure('write EPROTO SSL routines:tlsv1 alert internal error'), true)
  assert.equal(transientSourceFailure('EPROTO certificate error: tlsv1 alert internal error'), false)
})

test('the delayed pass retries only temporary network and widget failures',()=>{
  for (const msg of ['page.goto: Timeout 32000ms exceeded.', 'ECONNRESET', 'Official widget did not load', 'Prayer page HTTP 503']) {
    assert.equal(transientSourceFailure(Error(msg)),true)
  }
  for (const msg of ['HTTP 403', '429 timeout', 'wrong year', 'invalid date', 'certificate error', 'Maghrib disagrees with local sunset']) {
    assert.equal(transientSourceFailure(msg),false)
  }
  assert.deepEqual(retrySelection([
    {name:'ICI',status:'failed',retryKey:'ICI'},
    {name:'SMS',status:'success'},
    {name:'Access refused',status:'failed'},
    {name:'Official widget',status:'failed',retryKey:'DFW18'},
    {name:'ICI',status:'failed',retryKey:'ICI'},
  ]),['ICI','DFW18'])
})
