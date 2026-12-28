'use client'

import { useState, useMemo, useEffect } from 'react'
import { offlineKey, offlineSchedules } from '@/lib/offline-schedules'
import { useRouter } from 'next/navigation'
import { dallasDate, dallasMinutes } from '@/lib/dallas-date'
import { MasjidWithPrayers, PrayerCardData, MasjidIqamaTime, PrayerKey, AdhanTimes } from '@/types'
import { getPrayersForDay, getNextPrayerIndex, parseTime } from '@/lib/prayer-utils'
import { upcomingFridayService } from '@/lib/friday'
import { isFridayToday } from '@/lib/utils'
import { usePrayerSwipe } from '@/hooks/usePrayerSwipe'
import { useSettings } from '@/hooks/useSettings'
import AppHeader from './app-header'
import PrayerFocusRail from './prayer-focus-rail'
import SettingsSheet from './settings-sheet'
import Nearby from './nearby'
import { readyForNearbyOffer } from '@/lib/nearby'
import FridayTimes from './friday-times'
import BottomNav from './bottom-nav'
import FirstVisitGuide from './first-visit-guide'

interface Props {
  data: MasjidWithPrayers[]
  adhanTimes: AdhanTimes
}

function isPast(timeStr: string | null, now: Date): boolean {
  if (!timeStr) return false
  const parts = parseTime(timeStr)
  if (!parts) return false
  return parts[0] * 60 + parts[1] < dallasMinutes(now)
}

export default function Dashboard({ data: all, adhanTimes }: Props) {
  const data = useMemo(() => all.filter(row => !row.friday_only), [all])
  const extraFriday = useMemo(() => all.filter(row => row.friday_only), [all])
  const router = useRouter()
  useEffect(() => {
    try {
      const saved = offlineSchedules(all,new Date())
      if (saved.length) localStorage.setItem(offlineKey,JSON.stringify(saved))
    } catch { /* Private browsing or full storage must not block live schedules. */ }
  }, [all])
  const [clock, setClock] = useState(() => new Date())
  useEffect(() => {
    const tick = setInterval(() => setClock(new Date()), 30000)
    const refresh = () => { if (document.visibilityState === 'visible') router.refresh() }
    const polling = setInterval(refresh, 300000)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(tick); clearInterval(polling); document.removeEventListener('visibilitychange', refresh) }
  }, [router])
  const isFriday = isFridayToday()
  const prayers  = getPrayersForDay(isFriday)
  const { settings, loaded, chooseMasjids } = useSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)

  const visibleData = useMemo(() => {
    if (!loaded || settings.selectedMasjidIds.length === 0) return data
    const lookup = new Map(data.map(row => [row.id, row]))
    const selected = settings.selectedMasjidIds.flatMap(id => lookup.get(id) ?? [])
    return selected.length ? selected : data
  }, [data, settings.selectedMasjidIds, loaded])

  const jummahTime = useMemo(() => upcomingFridayService(visibleData, clock), [visibleData, clock])

  const timesForIndex = useMemo<Record<PrayerKey, string | null>>(() => ({
    fajr:    adhanTimes.fajr,
    dhuhr:   adhanTimes.dhuhr,
    asr:     adhanTimes.asr,
    maghrib: adhanTimes.maghrib,
    isha:    adhanTimes.isha,
    jummah:  jummahTime,
  }), [adhanTimes, jummahTime])

  const nextIndex = getNextPrayerIndex(timesForIndex, isFriday, clock)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const activeIndex = selectedIndex ?? nextIndex

  const select = (index: number) => setSelectedIndex(index === nextIndex ? null : index)
  const swipe = usePrayerSwipe(activeIndex, select)

  const cards: PrayerCardData[] = useMemo(() =>
    prayers.map(prayer => {
      const pKey = prayer.key

      const iqamaTimes: MasjidIqamaTime[] = visibleData.map(entry => {
        const pt = entry.prayer_times
        let iqama: string | null = null
        let iqama2: string | null = null
        let iqama3: string | null = null

        if (pt) {
          if (pKey === 'jummah' && pt.date === dallasDate(clock) &&
              pt.friday_date === pt.date && !entry.friday_conflict) {
            iqama  = pt.jummah1 ?? null
            iqama2 = pt.jummah2 ?? null
            iqama3 = pt.jummah3 ?? null
          } else if (pKey !== 'jummah') {
            iqama = pt[pKey as keyof typeof pt] as string | null
          }
        }

        return {
          masjid: entry,
          iqama,
          iqama2,
          iqama3,
          isPast: isPast(iqama3 ?? iqama2 ?? iqama, clock),
          stale: !!pt && pt.date !== dallasDate(),
          sourceUrl: pt?.source_url ?? entry.website_url,
        }
      })

      const adhanTime = pKey === 'jummah'
        ? jummahTime
        : adhanTimes[pKey as keyof AdhanTimes] ?? null

      return {
        prayer,
        adhanTime,
        iqamaTimes,
        isFriday,
      }
    }),
    [prayers, visibleData, adhanTimes, jummahTime, isFriday, clock]
  )

  return (
    <main className="page-wrap">
      <div className="relative z-10" {...swipe}>
        <AppHeader
          card={cards[activeIndex]}
          isNext={activeIndex === nextIndex}
          onSettingsOpen={() => setSettingsOpen(true)}
        />

        <PrayerFocusRail
          cards={cards}
          active={activeIndex}
          onSelect={select}
          all={data}
          now={clock}
        >
          {loaded && data.length > 0 && <div className="quick-links">
            <Nearby data={data} onSelect={chooseMasjids} automatic={process.env.NEXT_PUBLIC_NEARBY_PROMPT !== '0' && readyForNearbyOffer(data, dallasDate(clock))} />
            <FridayTimes rows={visibleData} extra={extraFriday} today={dallasDate(clock)} />
          </div>}
        </PrayerFocusRail>
      </div>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        masjids={data}
        selected={settings.selectedMasjidIds}
        choose={chooseMasjids}
      />

      {!data.length && <p role="status" className="mx-5 rounded-xl bg-white p-4 text-sm">Prayer data is temporarily unavailable. <a href="/offline.html" className="underline">Check saved times</a> or visit your masjid website.</p>}
      <FirstVisitGuide />
      <BottomNav />
    </main>
  )
}
