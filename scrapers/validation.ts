import catalog from '../data/dfw.json'
import type { ScrapedPrayerTimes } from './database'
import { normalizeTime } from './normalizeTime'

export function validatePrayerTimes(data: ScrapedPrayerTimes): void {
  const daily = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
  const friday = new Date(data.date+'T12:00:00Z').getUTCDay() === 5
  const replacesDhuhr = friday && data.jummah1 &&
    ['Unity Islamic Center (Mansfield Masjid)', 'Islamic Association of Lewisville and Flower Mound'].includes(data.masjidName)
  const fridayOnly = catalog.some(s => s.name === data.masjidName && s.adapter === 'friday-only')
  if (fridayOnly && (!data.jummah1 || daily.some(key => data[key]))) {
    throw Error('Expected a published Friday-only schedule')
  }
  const missing = fridayOnly ? [] : daily.filter(key => !data[key] && !(key === 'dhuhr' && replacesDhuhr))
  if (missing.length) throw new Error(`Incomplete prayer schedule: missing ${missing.join(', ')}`)
  for (const key of [...daily, 'jummah1', 'jummah2', 'jummah3'] as const) {
    if (data[key] && normalizeTime(data[key]) !== data[key]) {
      throw new Error(`Invalid ${key} time: ${data[key]}`)
    }
  }
}
