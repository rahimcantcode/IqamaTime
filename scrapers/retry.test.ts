import assert from 'node:assert/strict'
import test from 'node:test'
import { retrySelection, transientSourceFailure } from './retry'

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
