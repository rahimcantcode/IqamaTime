import * as cheerio from 'cheerio'
import { dallasDate } from '../lib/dallas-date'
import { dedupeParsedEvents, eventText, eventTime, validEventDate, type EventSource } from './event-parsing'
import type { ScrapedCommunityEvent } from './database'
import { launchBrowser } from './browser'

/** Only follow the public calendar embedded by the official source page. */
export function styledCalendarUrl(html: string): string | null {
  const $ = cheerio.load(html)
  for (const element of $('iframe[src]').toArray()) {
    try {
      const url = new URL($(element).attr('src')!)
      if (url.origin === 'https://embed.styledcalendar.com' && /^#[A-Za-z0-9]+$/.test(url.hash)) return url.toString()
    } catch { /* An unrelated iframe is not an event source. */ }
  }
  return null
}

export function parseStyledCalendar(html: string, source: EventSource, pageUrl: string, today = dallasDate()): ScrapedCommunityEvent[] {
  const $ = cheerio.load(html)
  const events: ScrapedCommunityEvent[] = []
  $('td[data-date]').each((_, cell) => {
    const date = validEventDate($(cell).attr('data-date') || '')
    if (!date || date < today) return
    $(cell).find('.fc-event').each((_, element) => {
      const node = $(element)
      const title = eventText(node.find('.fc-event-title').text())
      if (!title) return
      const rawTime = node.find('.fc-event-time').text().trim()
      // FullCalendar renders 7a / 8:45p; use its explicit meridiem, never guess.
      const time = rawTime ? eventTime(rawTime.replace(/(\d)\s*([ap])$/i, '$1 $2m')) : null
      if (rawTime && !time) throw new Error(`Unrecognized calendar time: ${rawTime}`)
      events.push({ title, eventDate: date, eventTime: time, location: source.masjidName,
        speakers: null, description: 'Listed on the masjid calendar. Confirm details with the organizer.',
        imageUrl: null, sourceUrl: pageUrl, sourceName: source.name })
    })
  })
  return dedupeParsedEvents(events)
}

export async function collectStyledCalendar(html: string, source: EventSource, pageUrl: string, browserFactory = launchBrowser): Promise<ScrapedCommunityEvent[]> {
  const url = styledCalendarUrl(html)
  if (!url) return []
  const browser = await browserFactory()
  try {
    const context = await browser.newContext({ timezoneId: 'America/Chicago', locale: 'en-US', viewport: { width: 1280, height: 900 } })
    const page = await context.newPage()
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.locator('td[data-date] .fc-event').first().waitFor({ timeout: 20000 })
    const events = parseStyledCalendar(await page.content(), source, pageUrl)
    // Include next month so a weekly run near month end still covers the week ahead.
    const previousHeading = await page.locator('.fc-toolbar-title').innerText()
    await page.locator('.fc-next-button').click()
    await page.waitForFunction(heading => document.querySelector('.fc-toolbar-title')?.textContent !== heading, previousHeading)
    await page.locator('td[data-date] .fc-event').first().waitFor({ timeout: 20000 })
    events.push(...parseStyledCalendar(await page.content(), source, pageUrl))
    if (!events.length) throw new Error(`${source.name}: embedded calendar returned no upcoming events`)
    return dedupeParsedEvents(events)
  } finally {
    await browser.close()
  }
}
