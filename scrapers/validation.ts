import catalog from '../data/dfw.json'
import type { ScrapedPrayerTimes } from './database'
import { normalizeTime } from './normalizeTime'
import { parseTime } from '../lib/prayer-utils'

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
  const minutes = (time: string) => {
    const [h,m] = parseTime(time)!
    return h*60+m
  }
  const starts = [data.jummah1,data.jummah2,data.jummah3].filter((t): t is string => !!t).map(minutes)
  if (starts.some((m,i) => m < 660 || m > 1020 || (i > 0 && m <= starts[i-1])) ||
      (!data.jummah1 && data.jummah2) || (!data.jummah2 && data.jummah3)) {
    throw Error('Invalid Friday service sequence')
  }
  if (!fridayOnly) {
    const values = daily.map(key => minutes(data[key] ?? data.jummah1!))
    if (values[0] < 210 || values[0] > 510 || values[1] < 660 || values[1] > 960 ||
        values[3] < 1000 || values[3] > 1305 || values[4] > 1439 ||
        values.some((m,i) => i > 0 && m <= values[i-1])) throw Error('Implausible daily sequence')
  }
}
