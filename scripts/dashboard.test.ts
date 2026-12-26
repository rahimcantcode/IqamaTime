import { test } from 'node:test'
import assert from 'node:assert/strict'
import { render } from './dashboard'
test('the local dashboard treats empty feeds as missing and never renders account data',()=>{
  const page=render([],[],'2026-12-26')
  assert.match(page,/0 of 63 schedules current/)
  assert.ok(page.includes('Islamic Center of Rowlett'))
  assert.ok(page.includes('missing from API'))
  assert.ok(!page.includes('session_token'))
})
