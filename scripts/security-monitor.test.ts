import { test } from 'node:test'
import assert from 'node:assert/strict'
import { alerts } from './security-monitor.mjs'

test('security checks distinguish normal, abusive and missing measurements', () => {
  const normal = {database_bytes:12000000,registrations:2,failed:3,blocked:1}
  assert.deepEqual(alerts(normal),[])
  assert.equal(alerts({...normal,blocked:10}).length,1)
  assert.equal(alerts({database_bytes:375000000,registrations:30,failed:30,blocked:10}).length,4)
  assert.throws(()=>alerts({...normal,failed:-1}))
  assert.throws(()=>alerts({...normal,database_bytes:0}))
})
