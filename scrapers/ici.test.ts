import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fetchIrvingPage } from './ici'

test('Irving retries the official daily schedule when the homepage times out', async () => {
  const urls: string[] = []
  const result = await fetchIrvingPage(async url => {
    urls.push(url)
    if (urls.length === 1) throw new Error('timeout')
    return '<li><span>Fajr:</span><span class="dpt_jamah">6:30 am</span></li>'
  })
  assert.deepEqual(urls, ['https://www.irvingmasjid.org', 'https://www.irvingmasjid.org/daily-prayer-time/'])
  assert.equal(result.sourceUrl, urls[1])
  assert.match(result.html, /6:30 am/)
})

test('Irving fails visibly when both official pages are unavailable', async () => {
  await assert.rejects(fetchIrvingPage(async () => { throw new Error('source unavailable') }), /source unavailable/)
})
