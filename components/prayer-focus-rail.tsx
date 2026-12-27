'use client'

import { useState, type ReactNode } from 'react'
import { timeStrToDate } from '@/lib/prayer-utils'
import type { PrayerCardData, MasjidWithPrayers } from '@/types'
import MasjidList from './masjid-list'
import PrayerCardActions from './prayer-card-actions'
import Discovery from './discovery'

interface Props {
  cards: PrayerCardData[]
  initialIndex: number
  all: MasjidWithPrayers[]
  now: Date
  children: ReactNode
}

export default function PrayerFocusRail({ cards, initialIndex, all, now, children }: Props) {
  const [selected, select] = useState<number | null>(null)
  const active = selected ?? initialIndex
  const { prayer, adhanTime, iqamaTimes } = cards[active]
  const target = adhanTime && timeStrToDate(adhanTime, now)
  const friday = prayer.key === 'jummah'
  const [start, setStart] = useState<[number, number] | null>(null)
  return <>
    <div className="prayer-switch" role="group" aria-label="Compare prayer times">
      {cards.map(({prayer: p, adhanTime: time}, i) =>
        <button key={p.key} aria-pressed={active === i} onClick={() => select(i === initialIndex ? null : i)}
          aria-label={p.displayName + (p.key === 'jummah' ? ' service, ' : ' adhan, ') + (time || 'unavailable')}>
          {p.displayName}<strong>{time?.replace(/\s*[AP]M$/i, '') || 'N/A'}</strong>
        </button>)}
    </div>
    {children}
    <div className="flex items-center justify-between gap-2 py-2">
      <h2 className="heading" aria-live="polite">{friday ? 'Friday services' : prayer.displayName + ' iqama'}</h2>
      <Discovery rows={all} prayer={prayer} now={now}/>
    </div>
    {friday && <p className="muted">Confirm khutbah and prayer start times with the masjid.</p>}
    {target && target <= now && <div className="check-actions">
      <PrayerCardActions key={prayer.key} prayerKey={prayer.key} prayerLabel={prayer.displayName} adhanTime={adhanTime} adhanPast/>
    </div>}
    <div onTouchStart={e => setStart(e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null)}
      onTouchEnd={e => {
        if (!start || e.touches.length) return
        const dx = e.changedTouches[0].clientX - start[0]
        if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - start[1]) * 2)
          select((active + (dx < 0 ? 1 : -1) + cards.length) % cards.length)
        setStart(null)
      }}>
      <MasjidList iqamaTimes={iqamaTimes} isJummah={friday} accentColor="#153f35"/>
    </div>
  </>
}
