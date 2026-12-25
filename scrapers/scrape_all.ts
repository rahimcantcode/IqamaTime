#!/usr/bin/env node
/**
 * Master scraper runner
 * Runs all masjid scrapers and logs results.
 * Schedule: 06:17 and 10:17 UTC daily, plus Friday at 15:37 UTC on GitHub Actions.
 *
 * Usage:
 *   npx tsx scrapers/scrape_all.ts
 *   node --loader ts-node/esm scrapers/scrape_all.ts
 */
import { config } from 'dotenv'
config({ path: '.env.local' })

import { scrapeICR    } from './icr'
import { scrapeEPIC   } from './epic'
import { scrapeAIA    } from './aia'
import { scrapeSMS    } from './sms'
import { scrapeVRIC   } from './vric'
import { scrapeQalam  } from './qalam'
import { scrapeIACC   } from './iacc'
import { scrapeYaseen } from './yaseen'
import { scrapeIANT   } from './iant'
import { scrapeICI    } from './ici'
import { scrapeMAS    } from './mas'
import { scrapeAllen  } from './allen'
import { scrapeMIA    } from './mia'
import { scrapeFrisco } from './frisco'
import { runDFW } from './dfw'
import { transientSourceFailure, retrySelection, type RefreshResult } from './retry'
import { logger } from './logger'

interface ScraperDef {
  name: string
  fn: () => Promise<void>
}

const SCRAPERS: ScraperDef[] = [
  { name: 'ICR',    fn: scrapeICR    },
  { name: 'EPIC',   fn: scrapeEPIC   },
  { name: 'AIA',    fn: scrapeAIA    },
  { name: 'SMS',    fn: scrapeSMS    },
  { name: 'VRIC',   fn: scrapeVRIC   },
  { name: 'Qalam',  fn: scrapeQalam  },
  { name: 'IACC',   fn: scrapeIACC   },
  { name: 'Yaseen', fn: scrapeYaseen },
  { name: 'IANT',   fn: scrapeIANT   },
  { name: 'ICI',    fn: scrapeICI    },
  { name: 'MAS',    fn: scrapeMAS    },
  { name: 'Allen',  fn: scrapeAllen  },
  { name: 'MIA',    fn: scrapeMIA    },
  { name: 'Frisco', fn: scrapeFrisco },
]

const MAX_RETRIES = 2
const RETRY_DELAY_MS = 3000

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function runWithRetry(scraper: ScraperDef, max = MAX_RETRIES): Promise<RefreshResult> {
  for (let attempt = 1; attempt <= max; attempt++) {
    try {
      await scraper.fn()
      return {name:scraper.name,status:'success'}
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      const temporary=transientSourceFailure(err)
      if (attempt < max && temporary) {
        logger.warn(scraper.name, `Attempt ${attempt} failed (${msg}). Retrying in ${RETRY_DELAY_MS}ms...`)
        await sleep(RETRY_DELAY_MS)
      } else {
        logger.error(scraper.name, `Attempt ${attempt} failed: ${msg}`)
        return {name:scraper.name,status:'failed',retryKey:temporary ? scraper.name : undefined}
      }
    }
  }
  return {name:scraper.name,status:'failed'}
}

async function runAll() {
  const totalStart = Date.now()
  console.log(`\n${'─'.repeat(60)}`)
  console.log(`  IqamaTime Scraper — ${new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' })}`)
  console.log(`${'─'.repeat(60)}\n`)

  const results: RefreshResult[] = []

  // Run scrapers concurrently (light ones) but rate-limit heavy ones
  const selected = SCRAPERS.filter(s => !process.env.SCRAPE_ONLY || process.env.SCRAPE_ONLY.split(',').includes(s.name))
  const lightScrapers  = selected.filter(s => !['VRIC', 'AIA', 'Frisco'].includes(s.name))
  const heavyScrapers  = selected.filter(s =>  ['VRIC', 'AIA', 'Frisco'].includes(s.name))

  // Light scrapers: run concurrently
  const lightResults = await Promise.all(
    lightScrapers.map(s => runWithRetry(s))
  )
  results.push(...lightResults)

  // Heavy scrapers (Playwright): run sequentially to avoid resource contention
  for (const s of heavyScrapers) {
    results.push(await runWithRetry(s))
  }

  results.push(...await runDFW())
  const retry = retrySelection(results)
  if (retry.length && process.env.SCRAPE_RETRY_TRANSIENT === '1') {
    console.log('Retrying temporary failures after 45 seconds:', retry.join(', '))
    await sleep(45000)
    const retried: RefreshResult[] = []
    for (const s of selected.filter(s=>retry.includes(s.name))) retried.push(await runWithRetry(s,1))
    const dfw = retry.filter(key=>/^DFW\d+$/.test(key))
    if (dfw.length) retried.push(...await runDFW(dfw))
    for(const item of retried){
      const index=results.findIndex(row=>row.name===item.name && row.status==='failed')
      if(index>=0) results[index]=item
    }
  }
  const duration = ((Date.now() - totalStart) / 1000).toFixed(1)
  const success  = results.filter(r => r.status === 'success').length
  const failed   = results.filter(r => r.status === 'failed').length

  console.log(`\n${'─'.repeat(60)}`)
  console.log(`  Results: ${success} succeeded · ${failed} failed · ${duration}s total`)
  console.log(`${'─'.repeat(60)}`)

  results.forEach(r => {
    const icon = r.status === 'success' ? '✓' : '✗'
    const color = r.status === 'success' ? '\x1b[32m' : '\x1b[31m'
    console.log(`  ${color}${icon}\x1b[0m ${r.name}`)
  })

  console.log()
  process.exit(failed > 0 ? 1 : 0)
}

runAll().catch(err => {
  console.error('Fatal error in scrape_all:', err)
  process.exit(1)
})
