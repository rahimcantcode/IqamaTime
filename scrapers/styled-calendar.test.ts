import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseStyledCalendar, styledCalendarUrl } from './styled-calendar'

const source = { name: 'SMS Masjid of Sachse', masjidName: 'SMS Masjid of Sachse', url: 'https://sachsemasjid.org', paths: ['/sms-events-calendar/'] }
const card = (title: string, time: string) => `<a class="fc-event"><div class="fc-event-time">${time}</div><div class="fc-event-title">${title}</div></a>`

test('embedded calendar only accepts the official HTTPS embed host', () => {
  assert.equal(styledCalendarUrl('<iframe src="https://embed.styledcalendar.com/#JQUqi6wfcBL7VQCZRxoO"></iframe>'), 'https://embed.styledcalendar.com/#JQUqi6wfcBL7VQCZRxoO')
  assert.equal(styledCalendarUrl('<iframe src="https://embed.styledcalendar.com.evil.example/#id"></iframe>'), null)
  assert.equal(styledCalendarUrl('<iframe src="http://embed.styledcalendar.com/#id"></iframe>'), null)
})

test('rendered calendar keeps explicit dates, noon/midnight and separate occurrences', () => {
  const html = `<table><tr><td data-date="2026-12-12">${card('Old class', '7a')}</td><td data-date="2026-12-13">${card('Fajr Khatira', '7a')}${card('Isha Khatira', '8:45p')}${card('Noon class', '12p')}${card('Midnight class', '12a')}</td><td data-date="2026-12-14">${card('Fajr Khatira', '7a')}</td></tr></table>`
  const events = parseStyledCalendar(html, source, source.url, '2026-12-13')
  assert.deepEqual(events.map(x => x.eventTime), ['7:00 AM', '8:45 PM', '12:00 PM', '12:00 AM', '7:00 AM'])
  assert.equal(events.at(-1)?.eventDate, '2026-12-14')
  assert.ok(events.every(x => x.sourceUrl === source.url))
})

test('malformed dates are ignored and ambiguous event times fail the refresh', () => {
  assert.deepEqual(parseStyledCalendar(`<table><tr><td data-date="2026-02-31">${card('Class', '7a')}</td></tr></table>`, source, source.url, '2026-01-01'), [])
  assert.throws(() => parseStyledCalendar(`<table><tr><td data-date="2026-12-13">${card('Class', '7')}</td></tr></table>`, source, source.url, '2026-12-13'), /Unrecognized calendar time/)
})
