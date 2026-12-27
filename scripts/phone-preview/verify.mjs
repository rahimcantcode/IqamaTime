// Run immediately after publishing, against the local output used for that deploy.
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const root = 'mobile/dist/phone'
const base = 'https://iqamatime-iphone.vercel.app'
const files = (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter(f => f.isFile() && f.name !== 'vercel.json')
assert(files.some(f => f.name === 'manifest.json'))
assert(files.some(f => f.name === 'preview.html'))
const pending = files.slice()
async function checkFiles() {
  while (pending.length) {
    const f = pending.pop()
    const local = join(f.parentPath, f.name)
    const path = local.slice(root.length)
    const manifest = path === '/manifest.json'
    const r = await fetch(base + (path === '/index.html' ? '/' : path), {
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
      headers: manifest ? { 'expo-platform': 'ios', accept: 'application/expo+json' } : {}
    })
    assert.equal(r.status, 200, path)
    if (manifest) {
      assert.match(r.headers.get('content-type'), /^application\/expo\+json\b/)
      assert.equal(r.headers.get('expo-protocol-version'), '0')
    }
    const localBytes = await readFile(local)
    assert(localBytes.equals(Buffer.from(await r.arrayBuffer())), 'Deployed content mismatch for ' + path)
  }
}
await Promise.all(Array.from({ length: 4 }, checkFiles))
console.log('Verified ' + files.length + ' deployed files')
