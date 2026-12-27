// Run immediately after publishing, against the local output used for that deploy.
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

const root = 'mobile/dist/phone'
const base = 'https://iqamatime-iphone.vercel.app'
const files = (await readdir(root, { recursive: true, withFileTypes: true })).filter(
  (f) => f.isFile() && f.name !== 'vercel.json',
)
assert(files.some((f) => f.name === 'manifest.json'))
assert(files.some((f) => f.name === 'preview.html'))
const published = JSON.parse(await readFile(root + '/ios-js.json', 'utf8'))
assert.deepEqual(JSON.parse(await readFile(root + '/ios-update.json', 'utf8')), published)
assert.match(published.launchAsset.url, /\.js$/)
assert.equal(published.launchAsset.contentType, 'application/javascript')
assert.deepEqual(JSON.parse(await readFile(root + '/manifest.json', 'utf8')), published)
assert.equal(published.runtimeVersion, 'exposdk:58.0.0')
assert.equal(published.extra.expoClient.sdkVersion, '58.0.0')
assert(
  !published.extra.expoGo && !published.extra.expoClient.hostUri,
  'Expected a published export',
)
assert(published.assets.length > 0)
for (const asset of [published.launchAsset, ...published.assets]) {
  assert.match(asset.hash, /^[a-zA-Z0-9_-]{43}$/)
  const file = '/updates/' + asset.hash + (asset.fileExtension ?? '.js')
  assert.match(file, /^\/updates\/[a-zA-Z0-9_-]+\.(js|ttf|webp|jpg)$/)
  assert.equal(asset.url, base + file)
  const bytes = await readFile(root + file)
  assert.equal(createHash('sha256').update(bytes).digest('base64url'), asset.hash)
}
const pending = files.slice()
async function checkFiles() {
  while (pending.length) {
    const f = pending.pop()
    const local = join(f.parentPath, f.name)
    const path = local.slice(root.length)
    const manifest = ['/manifest.json', '/ios-update.json', '/ios-js.json'].includes(path)
    const r = await fetch(base + (path === '/index.html' ? '/' : path), {
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
      headers: manifest ? { 'expo-platform': 'ios', accept: 'application/expo+json' } : {},
    })
    assert.equal(r.status, 200, path)
    if (base + path === published.launchAsset.url)
      assert.match(r.headers.get('content-type'), /^(application|text)\/javascript\b/)
    if (manifest) {
      assert.match(r.headers.get('content-type'), /^application\/expo\+json\b/)
      assert.equal(r.headers.get('expo-protocol-version'), '1')
    }
    const localBytes = await readFile(local)
    assert(
      localBytes.equals(Buffer.from(await r.arrayBuffer())),
      'Deployed content mismatch for ' + path,
    )
  }
}
await Promise.all(Array.from({ length: 4 }, checkFiles))
console.log('Verified ' + files.length + ' deployed files')
