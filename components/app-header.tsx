'use client'

import { MapPin, SlidersHorizontal } from 'lucide-react'
import { formatDate, formatTime } from '@/lib/utils'
import { getHijriDate, timeStrToDate, formatCountdownText } from '@/lib/prayer-utils'
import { useCurrentTime } from '@/hooks/useCountdown'

interface Props {
  nextPrayerName: string
  nextPrayerTime: string | null
  friday: boolean
  onSettingsOpen: () => void
}

export default function AppHeader({ nextPrayerName, nextPrayerTime, friday, onSettingsOpen }: Props) {
  const now = useCurrentTime()
  const target = nextPrayerTime && timeStrToDate(nextPrayerTime, now)
  const remaining = target ? Math.ceil((+target - +now) / 1000) : 0

  return <header>
    <div className="flex items-center justify-between gap-2">
      <h1 className="brand">IqamaTime</h1>
      <button onClick={onSettingsOpen} aria-label="Select masjids in DFW" className="flex min-h-11 items-center gap-1 text-sm font-semibold">
        <MapPin size={15}/> DFW <SlidersHorizontal className="ml-1" size={17}/>
      </button>
    </div>
    <p className="muted mb-3" suppressHydrationWarning>{formatDate(now)} · {formatTime(now)}</p>
    <div className="courtyard">
      {target && remaining >= -59 ? <>
        <p className="eyebrow">{friday ? 'Next listed service' : 'Next adhan'}</p>
        <p className="mt-2 text-lg font-semibold">{nextPrayerName}</p>
        <strong>{nextPrayerTime}</strong>
        <p suppressHydrationWarning>{formatCountdownText(remaining)}</p>
      </> : <>
        <p className="eyebrow">Dallas • Fort Worth</p>
        <strong>Today’s prayers</strong>
        <p>{target ? 'Today’s adhans have ended' : 'Adhan times unavailable'}</p>
      </>}
    </div>
    <p className="mt-2 text-center text-xs text-[var(--text-muted)]" suppressHydrationWarning>{getHijriDate()}</p>
  </header>
}
