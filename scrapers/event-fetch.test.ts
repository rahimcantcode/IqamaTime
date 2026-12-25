import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readEventPage } from './events'
import { loadMasPrograms } from './mas'

test('event page retries one transient read and stops on denial',async()=>{
  let calls=0
  const result=await readEventPage('https://example.org',async()=>{
    if (++calls===1) throw Error('timeout of 20000ms exceeded')
    return 'ok'
  },0)
  assert.equal(result,'ok')
  assert.equal(calls,2)
  calls=0
  await assert.rejects(readEventPage('https://example.org',async()=>{calls++;throw Error('HTTP 403')},0))
  assert.equal(calls,1)
  calls=0
  await assert.rejects(readEventPage('https://example.org',async()=>{calls++;throw Error('HTTP 503')},0))
  assert.equal(calls,2)
})
test('only complete MAS programs are eligible to replace the previous feed',async()=>{
  const card='<a class="card program-item reveal" href="program-school.html"><h3 class="card__title">School</h3></a>'
  const [event]=await loadMasPrograms(async url=>{
    assert.equal(url,'https://masdfw.org/programs.html')
    return card
  })
  assert.equal(event.sourceUrl,'https://masdfw.org/program-school.html')
  await assert.rejects(loadMasPrograms(async()=>card+'<a class="program-item"></a>'), /Incomplete/)
  await assert.rejects(loadMasPrograms(async()=>'<title>Access Denied</title>'), /unavailable/)
  await assert.rejects(loadMasPrograms(async()=>'<html></html>'),/preserving/)
})
