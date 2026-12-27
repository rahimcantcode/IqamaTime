// Package an actual Expo production export. A Metro manifest, even with
// dev=false, requires matching Expo logins on physical iPhones.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { Script } from 'node:vm'

const host = 'iqamatime-iphone.vercel.app'
const base = 'https://' + host
const out = 'mobile/dist/phone'
const src = 'mobile/dist/preview-js'
const read = (file) => JSON.parse(readFileSync(src + '/' + file, 'utf8'))
const { bundle, assets } = read('metadata.json').fileMetadata.ios
const modules = createRequire(resolve('mobile/package.json'))
const { exp } = modules('@expo/config').getConfig(resolve('mobile'), { isPublicConfig: true })
assert.equal(exp.sdkVersion, '58.0.0')
assert(!exp.runtimeVersion, 'The preview must target the Expo Go SDK')
assert.match(bundle, /^_expo\/static\/js\/ios\/index-[0-9a-f]+\.js$/)
// Parse without executing. Even a renamed Hermes file must fail before packaging.
const code = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(src + '/' + bundle))
assert(code.length > 0 && !code.includes('\0'))
new Script(code, { filename: bundle })
assert(assets.length > 0)

rmSync(out, { recursive: true, force: true })
mkdirSync(out + '/updates', { recursive: true })
const copy = (from, dest) => cpSync(from, out + '/' + dest, { recursive: true })
function publish(file, key, ext, contentType) {
  const bytes = readFileSync(src + '/' + file)
  const hash = createHash('sha256').update(bytes).digest('base64url')
  const path = '/updates/' + hash + '.' + ext
  writeFileSync(out + path, bytes)
  return {
    key: key || hash,
    hash,
    contentType,
    url: base + path,
    ...(key ? { fileExtension: '.' + ext } : {}),
  }
}

const types = { webp: 'image/webp', jpg: 'image/jpeg', ttf: 'font/ttf' }
const { name, slug, sdkVersion, version, platforms, orientation, userInterfaceStyle, ios } = exp
const manifest = {
  id: randomUUID(),
  createdAt: new Date().toISOString(),
  runtimeVersion: 'exposdk:' + sdkVersion,
  launchAsset: publish(bundle, null, 'js', 'application/javascript'),
  assets: assets.map(({ path, ext }) => {
    assert.match(path, /^assets\/[a-f0-9]{32}$/)
    assert(Object.hasOwn(types, ext))
    return publish(path, path.slice(7), ext, types[ext])
  }),
  metadata: {},
  extra: {
    scopeKey: base + '/ios-js.json',
    expoClient: {
      name,
      slug,
      sdkVersion,
      version,
      platforms,
      orientation,
      userInterfaceStyle,
      ios,
      icon: '/icon.png',
      iconUrl: base + '/icon.png',
    },
  },
}
assert.equal(new Set(manifest.assets.map((a) => a.key)).size, assets.length)
for (const endpoint of ['ios-js.json', 'ios-update.json', 'manifest.json'])
  writeFileSync(out + '/' + endpoint, JSON.stringify(manifest))

// Vercel excludes paths containing node_modules, including the Expo web
// font URL. Share the native font, then fingerprint the corrected script.
copy('mobile/dist/web/assets/_public', 'assets/_public')
const html = readFileSync('mobile/dist/web/index.html', 'utf8')
const script = html.match(/src="(\/_expo\/static\/js\/web\/index-[a-f0-9]+\.js)"/)?.[1]
assert(script)
const web = readFileSync('mobile/dist/web' + script, 'utf8')
  .replace(
    /\/assets\/node_modules\/@expo\/vector-icons\/build\/vendor\/react-native-vector-icons\/Fonts\/Feather\.[a-f0-9]+\.ttf/g,
    '/fonts/Feather.ttf',
  )
  .replace(
    /\/assets\/node_modules\/@expo-google-fonts\/noto-naskh-arabic\/400Regular\/NotoNaskhArabic_400Regular\.[a-f0-9]+\.ttf/g,
    '/fonts/Naskh.ttf',
  )
  .replace(
    /\/assets\/node_modules\/@expo-google-fonts\/inter\/(\w+)\/Inter_\1\.[a-f0-9]+\.ttf/g,
    (_, weight) => {
      // Reuse the exact font already packaged for the iPhone update.
      const font = readFileSync(
        'mobile/node_modules/@expo-google-fonts/inter/' + weight + '/Inter_' + weight + '.ttf',
      )
      const hash = createHash('sha256').update(font).digest('base64url')
      const asset = manifest.assets.find((a) => a.hash === hash)
      assert(asset, 'Missing Inter ' + weight)
      return new URL(asset.url).pathname
    },
  )
assert(
  web.includes('/updates/') &&
    web.includes('/fonts/Naskh.ttf') &&
    web.includes('/fonts/Feather.ttf') &&
    !web.includes('/assets/node_modules/'),
)
const browserScript = '/web-' + createHash('sha256').update(web).digest('hex').slice(0, 16) + '.js'
writeFileSync(out + browserScript, web)
writeFileSync(out + '/preview.html', html.replace(script, browserScript))
copy('public/icons/icon-512.png', 'icon.png')
copy(
  'mobile/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Feather.ttf',
  'fonts/Feather.ttf',
)
copy(
  'mobile/node_modules/@expo-google-fonts/noto-naskh-arabic/400Regular/NotoNaskhArabic_400Regular.ttf',
  'fonts/Naskh.ttf',
)
copy('public/art/dhuhr.webp', 'art/dhuhr.webp')
for (const file of ['index.html', 'privacy.html', 'support.html'])
  copy('scripts/phone-preview/' + file, file)
copy('scripts/phone-preview/vercel.json', 'vercel.json')
assert(readFileSync(out + '/index.html', 'utf8').includes('exps://' + host + '/ios-js.json'))
