// Run from the repository root after both npm ci installs and the Expo web export.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { setTimeout as pause } from 'node:timers/promises'
import assert from 'node:assert/strict'

const host = 'iqamatime-iphone.vercel.app'
const base = 'https://' + host
const local = 'http://127.0.0.1:8644'
const out = 'mobile/dist/phone'
const metro = spawn('node_modules/.bin/expo', [
  'start', '--go', '--no-dev', '--minify', '--localhost', '--max-workers', '2', '--port', '8644'
], {
  cwd: 'mobile', env: { ...process.env, CI: '1', EXPO_OFFLINE: '1', EXPO_NO_TELEMETRY: '1' },
  stdio: ['ignore', 'inherit', 'inherit']
})
async function read(path, headers = {}) {
  const url = new URL(path, local)
  assert.equal(url.origin, local)
  const r = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(120000) })
  assert(r.ok, 'Metro failed to serve ' + url.pathname)
  return r
}
try {
  for (let i = 0; i < 60; i++) {
    assert.equal(metro.exitCode, null)
    if (await read('/status').catch(() => false)) break
    await pause(500)
  }
  const manifest = await (await read('/', {
    'expo-platform': 'ios', accept: 'application/expo+json'
  })).json()
  const launch = new URL(manifest.launchAsset.url)
  launch.searchParams.set('lazy', 'false')
  const source = await (await read(launch)).text()
  assert(source.includes('__DEV__=false'))
  assert.equal(manifest.runtimeVersion, 'exposdk:58.0.0')
  const files = new Set()
  // Metro encodes paths outside the project in a query string. Use static paths
  // for both Expo Asset and the React Native image resolver.
  const bundle = source.replace(/^\/\/# sourceMappingURL=.*$/gm, '')
    .replace(/"httpServerLocation":\s*"\/assets\/\?unstable_path=([^"]+)"/g, (_, raw) => {
      const folder = decodeURIComponent(raw)
      assert(['./../public/art', './node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts'].includes(folder))
      files.add(folder)
      return '"httpServerLocation": "/' + (folder.endsWith('/art') ? 'art' : 'fonts') + '"'
    })
  assert.equal(files.size, 2)
  assert(!/127\.0\.0\.1:8644|\/workspace\/|\/Users\//.test(bundle))
  const digest = createHash('sha256').update(bundle).digest('hex')
  const name = 'ios-' + digest.slice(0, 16) + '.js'
  const { expoClient, expoGo } = manifest.extra
  for (const field of ['plugins', '_internal', 'android']) delete expoClient[field]
  Object.assign(expoClient, { icon: '/icon.png', iconUrl: base + '/icon.png', hostUri: host })
  expoGo.developer = { tool: 'expo-cli' }
  expoGo.debuggerHost = host
  manifest.launchAsset.url = base + '/' + name
  assert(!/127\.0\.0\.1|projectRoot|_internal/.test(JSON.stringify(manifest)))
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  const copy = (src, dest) => cpSync(src, out + '/' + dest, { recursive: true })
  // Vercel excludes paths containing node_modules, including the Expo web
  // font URL. Share the native font, then fingerprint the corrected script.
  copy('mobile/dist/web/assets/_public', 'assets/_public')
  const html = readFileSync('mobile/dist/web/index.html', 'utf8')
  const script = html.match(/src="(\/_expo\/static\/js\/web\/index-[a-f0-9]+\.js)"/)?.[1]
  assert(script)
  const web = readFileSync('mobile/dist/web' + script, 'utf8')
    .replace(/\/assets\/node_modules\/@expo\/vector-icons\/build\/vendor\/react-native-vector-icons\/Fonts\/Feather\.[a-f0-9]+\.ttf/g, '/fonts/Feather.ttf')
  assert(web.includes('/fonts/Feather.ttf') && !web.includes('/assets/node_modules/'))
  const browserScript = '/web-' + createHash('sha256').update(web).digest('hex').slice(0, 16) + '.js'
  writeFileSync(out + browserScript, web)
  writeFileSync(out + '/preview.html', html.replace(script, browserScript))
  copy('public/icons/icon-512.png', 'icon.png')
  copy('mobile/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Feather.ttf', 'fonts/Feather.ttf')
  for (const key of ['fajr','dhuhr','asr','maghrib','isha','garden','door','morning','evening','courtyard'])
    copy('public/art/' + key + '.webp', 'art/' + key + '.webp')
  copy('scripts/phone-preview/index.html', 'index.html')
  copy('scripts/phone-preview/vercel.json', 'vercel.json')
  assert(readFileSync(out + '/index.html', 'utf8').includes('exps://' + host + '/manifest.json'))
  writeFileSync(out + '/' + name, bundle)
  writeFileSync(out + '/manifest.json', JSON.stringify(manifest))
} finally {
  metro.kill()
}
