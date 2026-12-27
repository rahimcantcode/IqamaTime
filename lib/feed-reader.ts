import { decodeFeed, type PublicFeed } from './public-feed'
import { dallasDate } from './dallas-date'

export const maxBytes = 2 * 1024 * 1024
export function feedURL(origin: string) {
  if (!/^https:\/\/iqamatime-data\.[a-z0-9-]+\.workers\.dev$/.test(origin)) {
    throw Error('Invalid feed origin')
  }
  return origin+'/v1/dfw.json'
}

export async function readAsset(origin: string, timeout = 2000) {
  const response = await fetch(feedURL(origin), {
    signal:AbortSignal.timeout(timeout), redirect:'error', credentials:'omit', cache:'no-store',
  })
  if (!response.ok || !response.body || !/^application\/json\b/i.test(response.headers.get('content-type') ?? '') ||
      Number(response.headers.get('content-length')) > maxBytes) throw Error('Invalid feed response')
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8',{fatal:true})
  let total = 0
  let text = ''
  try {
    for (;;) {
      const {value,done} = await reader.read()
      if (done) return text+decoder.decode()
      total += value.byteLength
      if (total > maxBytes) throw Error('Feed size exceeded')
      text += decoder.decode(value,{stream:true})
    }
  } finally { await reader.cancel() }
}

// Coalesce concurrent requests per server process. Cache only public results.
// Never share a rejected promise or reuse a response across Dallas midnight.
export function sharedRead<T>(read:(date:string)=>Promise<T>, ttl=30000) {
  let entry: { date:string, until:number, promise:Promise<T> } | undefined
  return () => {
    const date = dallasDate()
    if (!entry || entry.date !== date || Date.now() >= entry.until) {
      const promise = read(date).then(data => {
        if (date !== dallasDate()) throw Error('Date changed during request')
        return data
      })
      entry = {date,until:Date.now()+ttl,promise}
      promise.catch(() => { if (entry?.promise === promise) entry = undefined })
    }
    return entry.promise
  }
}

export function feedReader(origin?: string, read = readAsset) {
  return sharedRead(async (): Promise<PublicFeed | null> => {
    if (!origin) return null
    try {
      return decodeFeed(JSON.parse(await read(origin)),new Date())
    } catch {
      console.warn('Public feed unavailable or outdated. Using origin.')
      return null
    }
  })
}
