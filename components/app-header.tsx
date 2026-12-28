'use client'

import Image from 'next/image'
import { ChevronDown, List } from 'lucide-react'
import { formatDate, formatTime } from '@/lib/utils'
import { getHijriDate, timeStrToDate, formatCountdownText } from '@/lib/prayer-utils'
import { useCurrentTime } from '@/hooks/useCountdown'
import type { PrayerCardData } from '@/types'
import Qibla from './qibla'

interface Props {
  card: PrayerCardData
  isNext: boolean
  onSettingsOpen: () => void
}

export default function AppHeader({ card, isNext, onSettingsOpen }: Props) {
  const now = useCurrentTime()
  const { prayer, adhanTime } = card
  const friday = prayer.key === 'jummah'
  const target = adhanTime && timeStrToDate(adhanTime, now)
  const remaining = target ? Math.ceil((+target - +now) / 1000) : 0
  const past = remaining <= -60
  const label = friday ? 'Listed service' : 'Today’s adhan'
  const nextLabel = friday ? 'Next listed service' : 'Next adhan'
  const unavailable = friday ? 'No upcoming service listed' : 'Adhan time unavailable'
  const elapsed = friday ? 'Service has started' : 'Adhan has passed'

  return <header>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="brand max-[350px]:text-2xl!">IqamaTime</h1>
      <button
        type="button"
        onClick={onSettingsOpen}
        aria-haspopup="dialog"
        className="pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--forest)]/15 bg-[var(--sage)] px-3 text-[var(--forest)] active:bg-[#cedfd4] max-[375px]:px-2"
      >
        <List size={16} aria-hidden="true" className="max-[375px]:hidden" />
        <span className="text-sm font-semibold">DFW Masjids</span>
        <ChevronDown size={14} strokeWidth={2.25} aria-hidden="true" />
      </button>
    </div>
    <p className="muted mb-3" suppressHydrationWarning>{formatDate(now)} · {formatTime(now)}</p>
    <div data-prayer-swipe className="overflow-clip">
      <div data-prayer-motion className="courtyard" data-prayer={prayer.key}>
        <div className="prayer-art">
          <Image src={friday ? '/art/courtyard.webp' : `/art/${prayer.key}.webp`}
            alt="" fill unoptimized loading="eager" fetchPriority="high" />
        </div>
        <p className="eyebrow">{isNext && remaining > 0 ? nextLabel : label}</p>
        <p className="mt-2 text-lg font-semibold">{prayer.displayName}</p>
        {target && <strong>{adhanTime}</strong>}
        <p suppressHydrationWarning>{!target ? unavailable : past ? elapsed : formatCountdownText(remaining)}</p>
      </div>
    </div>
    <p className="mt-2 text-center text-xs text-[var(--text-muted)]" suppressHydrationWarning>{getHijriDate()}</p>
    <Qibla />
  </header>
}
