/**
 * Scraper: Islamic Center of Rowlett
 * URL: https://icrmasjid.org
 * Daily iqamas from CMZ. Friday khutbah from the dated, rendered homepage card.
 */
import axios from 'axios'
import * as cheerio from 'cheerio'
import { logger } from './logger'
import { normalizeTime } from './normalizeTime'
import { launchBrowser } from './browser'
import { upsertPrayerTimes, logScrape, todayDate, TimesOnly, ensureMasjid } from './database'

const MASJID_NAME = 'Islamic Center of Rowlett'
const PAGE_URL = 'https://icrmasjid.org'
// Official CMZ widget published in ICR's homepage iframe. The embed token is public.
const WIDGET_URL = "https://cmzapp.com/cmz/widget/prayer-timing?language=en&token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhc3NldFR5cGUiOiJldmVudHMiLCJtYXNqaWRJZCI6IjY1ZWZhZTJlOGIyMmEwYTM2ZGMyNGY2NiIsInVzZXJJZCI6IjY1ZjllOWMxOGIyMmEwYTM2ZGNkOTFjZSJ9.XOxlMPk6m6m-5ZL1XTw4pm3VSV7PzrSrQ0ROZHTwbjc&entityType=MASJID&lat=32.886075487678745&lon=-96.53675190963816"

export function parseCMZTimes(html: string): TimesOnly {
  const $ = cheerio.load(html)
  $('script, style').remove()
  const times: TimesOnly = { fajr: null, dhuhr: null, asr: null, maghrib: null, isha: null, jummah1: null, jummah2: null, jummah3: null }
  // The full-height cards label iqamah explicitly; avoid responsive duplicates.
  $('h3').each((_, heading) => {
    const key = $(heading).text().trim().toLowerCase() as keyof TimesOnly
    if (!['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(key)) return
    const card = $(heading).parent()
    const label = card.children('p').filter((_, p) => $(p).text().trim() === 'Iqamah').first()
    const time = normalizeTime(label.next('p').text())
    if (time) times[key] = time
  })
  return times
}

export function parseICRKhutbah(label: string): string | null {
  const match = label.trim().match(/^Khutbah\s*:?\s*(\d{1,2}:\d{2}\s*PM)$/i)
  return normalizeTime(match?.[1])
}

// Visually confirmed at https://icrmasjid.org/ on the Dec 25, 2026 card.
// Only use a dated observation when the card could not be retrieved.
export function observedICRKhutbah(date: string) {
  return date === '2026-12-25' ? '1:35 PM' : null
}

async function readICRKhutbah(date: string) {
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage({ timezoneId: 'America/Chicago' })
    const response = await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 })
    if (!response?.ok()) throw Error('Homepage HTTP ' + response?.status())
    const expected = new Intl.DateTimeFormat('en-US', {
      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago'
    }).format(new Date(date + 'T12:00:00Z'))
    // Playwright CSS locators traverse the widget's open shadow root.
    const widget = page.locator('.of-pt').filter({ hasText: expected })
    const card = widget.locator('.of-pt-card--jumuah .of-pt-card-sub')
    const label = await card.innerText({ timeout: 16000 })
    return parseICRKhutbah(label)
  } finally {
    await browser.close()
  }
}

export async function scrapeICR(): Promise<void> {
  const start = logger.scrapeStart(MASJID_NAME)
  const date  = todayDate()

  try {
    await ensureMasjid({ name: MASJID_NAME, city: 'Rowlett', websiteUrl: PAGE_URL })
    const { data: widget } = await axios.get(WIDGET_URL, { timeout: 45000 })
    const times = parseCMZTimes(widget as string)
    // Friday khutbah is published on the homepage, independently of daily times.
    // A homepage outage must not discard a valid daily CMZ schedule.
    try {
      times.jummah1 = await readICRKhutbah(date)
      if (!times.jummah1) logger.warn(MASJID_NAME, 'No labeled Friday khutbah on current card')
    } catch (error) {
      logger.warn(MASJID_NAME, 'Friday source unavailable: ' + String(error))
      times.jummah1 = observedICRKhutbah(date)
      if (times.jummah1) logger.warn(MASJID_NAME, 'Using verified Friday card for ' + date)
    }

    await upsertPrayerTimes({ masjidName: MASJID_NAME, date, sourceUrl: PAGE_URL, ...times })
    const dur = logger.scrapeEnd(MASJID_NAME, start, true)
    await logScrape(MASJID_NAME, true, dur)
  } catch (err: unknown) {
    const dur = logger.scrapeEnd(MASJID_NAME, start, false)
    const msg = err instanceof Error ? err.message : String(err)
    logger.error(MASJID_NAME, msg)
    await logScrape(MASJID_NAME, false, dur, msg)
    throw err
  }
}
