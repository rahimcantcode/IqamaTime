import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openSnapshot, seal, validateSnapshot } from './snapshot'
test('backup round trip rejects changed bytes or wrong key',()=>{
  const data=Buffer.from('fixture')
  const saved=seal(data,'testing')
  assert.ok(openSnapshot(saved,'testing').equals(data))
  assert.throws(()=>openSnapshot(saved,'incorrect'))
  saved[62]^=1
  assert.throws(()=>openSnapshot(saved,'testing'))
})
test('restore validation rejects incomplete relationships',()=>{
  const data={masjids:[{id:1}],prayer_times:[{id:1,masjid_id:1}],app_users:[],user_settings:[],user_prayer_checkins:[],community_events:[]}
  validateSnapshot(data)
  assert.throws(()=>validateSnapshot({...data,user_settings:[{user_id:2}]}))
  assert.throws(()=>validateSnapshot({...data,masjids:[]}))
})
