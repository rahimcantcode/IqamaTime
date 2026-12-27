'use client'

import { ChevronDown, List } from 'lucide-react'
import { formatDate, formatTime } from '@/lib/utils'
import { getHijriDate, timeStrToDate, formatCountdownText } from '@/lib/prayer-utils'
import { useCurrentTime } from '@/hooks/useCountdown'
import Qibla from './qibla'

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
    <Qibla />
  </header>
}
