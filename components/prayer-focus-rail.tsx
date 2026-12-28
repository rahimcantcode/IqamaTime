'use client'

import type { ReactNode } from 'react'
import { timeStrToDate } from '@/lib/prayer-utils'
import type { PrayerCardData, MasjidWithPrayers } from '@/types'
import MasjidList from './masjid-list'
import PrayerCardActions from './prayer-card-actions'
import Discovery from './discovery'

interface Props {
  cards: PrayerCardData[]
  active: number
  onSelect: (index: number) => void
  all: MasjidWithPrayers[]
  now: Date
  children: ReactNode
}

export default function PrayerFocusRail({ cards, active, onSelect, all, now, children }: Props) {
  const { prayer, adhanTime, iqamaTimes } = cards[active]
  const target = adhanTime && timeStrToDate(adhanTime, now)
  const friday = prayer.key === 'jummah'
  return <>
    <div data-prayer-swipe className="prayer-switch" role="group" aria-label="Compare prayer times">
      {cards.map(({prayer: p, adhanTime: time}, i) =>
        <button key={p.key} aria-pressed={active === i} onClick={() => onSelect(i)}
          aria-label={p.displayName + (p.key === 'jummah' ? ' service, ' : ' adhan, ') + (time || 'unavailable')}>
          {p.displayName}<strong>{time?.replace(/\s*[AP]M$/i, '') || 'N/A'}</strong>
        </button>)}
    </div>
    {children}
    <div data-prayer-swipe className="overflow-clip">
      <div data-prayer-motion>
        <div className="flex items-center justify-between gap-2 py-2">
          <h2 className="heading" aria-live="polite">{friday ? 'Friday services' : prayer.displayName + ' iqama'}</h2>
          <Discovery rows={all} prayer={prayer} now={now}/>
        </div>
        {friday && <p className="muted">Confirm khutbah and prayer start times with the masjid.</p>}
        {target && target <= now && <div className="check-actions">
          <PrayerCardActions key={prayer.key} prayerKey={prayer.key} prayerLabel={prayer.displayName} adhanTime={adhanTime} adhanPast/>
        </div>}
        <MasjidList iqamaTimes={iqamaTimes} isJummah={friday} accentColor="#153f35"/>
      </div>
    </div>
  </>
}
