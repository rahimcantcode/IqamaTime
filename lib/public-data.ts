import { exportEvents } from './public-feed'
import { feedReader, sharedRead } from './feed-reader'
import { readSchedules, readEvents } from './public-origin'
import { fetchAdhanTimes } from './adhan-times'

const feed = feedReader(process.env.IQAMA_FEED_ORIGIN)
const originSchedules = sharedRead(readSchedules)
const originEvents = sharedRead(async date => exportEvents(await readEvents(date),new Date()))

export async function dashboardData() {
  const snapshot = await feed()
  const [data, adhanTimes] = await Promise.all([
    snapshot?.schedules ?? originSchedules().catch(() => []),
    snapshot?.adhan ?? fetchAdhanTimes(),
  ])
  return {data, adhanTimes}
}

export async function eventData() {
  return (await feed())?.events ?? originEvents()
}
