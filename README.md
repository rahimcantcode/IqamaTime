# IqamaTime

A Progressive Web App for Dallas-area Muslims showing prayer and iqama times across local masjids.

Live app: https://iqamatime-v2.vercel.app/

## Features

- Swipeable prayer cards for Fajr, Dhuhr, Asr, Maghrib, and Isha
- Friday services throughout the week and a Friday countdown
- Live countdown to prayer times
- Iqama times from Dallas-area masjids
- Installable PWA for iPhone Home Screen
- Daily scraping for masjid data

## Tech Stack

- Next.js App Router with TypeScript
- Tailwind CSS
- Framer Motion
- Supabase PostgreSQL
- Axios, Cheerio, and Playwright for scraping
- Vercel hosting

## Deployment

Add these environment variables in Vercel:

- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY
- SCRAPE_SECRET

## Running Scrapers

```bash
npm run scrape
```

## Masjids and location

[DFW prayer sources](DFW-SOURCES.md) lists the official websites, location coverage,
Friday labels and pending integrations. Only current schedules with locations are
eligible for the nearby list. ZIP search uses the ZIP center. Device location stays
in the browser. The manual option works independently of the one-time prompt.

## Refresh and verification

The daily schedules refresh at 12:12 AM and 3:12 AM Dallas time. Additional
refreshes run Thursday at 7:15 PM and Friday at 7:40 AM and 10:10 AM.
At 4:47 AM Dallas time a separate check can retry missing schedules. It
leaves current rows alone and stops if the public roster is inconsistent.
Events refresh Mondays at 12:07 UTC. A weekly review runs Monday at 6:17 AM
Dallas time. The private backup is due daily at 4:24 AM Dallas time. Maintenance
checks are due at 12:30 AM, 4:47 AM, 7:07 AM, 3:07 PM and 10:07 PM, plus
Thursday at 7:45 PM and Friday at 8:07 AM and 10:30 AM, all Dallas time.
Production uptime is scheduled at minutes 03, 13, 23, 33, 43 and 53 each hour.
Quality checks run on pushes to main and pull requests. These are target
times. GitHub can delay or drop scheduled events.

Check scheduled starts reads the workflow files and the main branch's run
history at minutes 08, 28 and 48. A scheduled check can request one catch-up
for the latest missed slot after 20 minutes for prayers or maintenance, 30
minutes for a backup or weekly job, or 15 minutes of uptime silence. A push
can cover the work but is reported separately from timer evidence. The
predawn retry requires its own check. Disabled, pending or already attempted
jobs are left alone. A failed data check still requires investigation.
The catch-up job has Actions write permission only, no checkout or app secrets.
Pull requests, pushes and manual checks only report. If GitHub delays every
timer, catch-up can also be late. Review the independent uptime alerts too.

View [check results](https://github.com/rahimcantcode/IqamaTime/actions).
For a local view of the public schedule feeds, run
`node --import tsx scripts/dashboard.ts` after installing dependencies on
Node 24. Open http://127.0.0.1:3263/ on the same computer. Stop with Ctrl+C.
The dashboard uses public schedules only.

Duplicate Vercel cron jobs are removed to avoid
running browser scrapers against the hosting account's CPU allowance.
GitHub may disable schedules after 60 days of repository inactivity. The weekly
health review must verify that the workflows remain enabled and successful.
Both HTTP refresh routes remain available for manual recovery and require a
Bearer token matching `CRON_SECRET` or `SCRAPE_SECRET`.
Never treat the caller-controlled `x-vercel-cron` header as authentication.

Sachse events include the official embedded calendar's current and next month,
with dates and times read in America/Chicago. A bounded calendar window must
not retire unseen future listings. Irving falls back to its official daily
prayer page when the homepage cannot be fetched.

Run `npm test`, `npm run lint`, and `npm run build` before publishing.
Run a read-only source check with `SCRAPE_DRY_RUN=1 npm run scrape`.
Optionally select sources with `SCRAPE_ONLY=ICR,MAS,MIA`.
Run `npm run scrape:events` for all supported community event scrapers.
A missing daily prayer or failed database write fails the job. Existing rows
are preserved when parsing fails. The app labels previous-day fallback data
and links to the mosque website when a time is unavailable.

Current source repairs (October 2026): Rowlett uses its published CMZ widget,
MAS Dallas uses the matching year/day in its official annual JavaScript schedule,
and McKinney uses AthanPlus embedded on mckinneymasjid.org. MAS fails explicitly
when the annual schedule year expires rather than silently reusing last year's
values. Friday times can refer to salah, khutbah, a first adhan or a service. Check the source label for each masjid.
