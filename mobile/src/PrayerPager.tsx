import type { ReactNode } from 'react'
import { PageStrip } from './PageStrip'
import { prayerPages } from './paging'

export type PrayerPagerProps = {
  index: number
  friday: boolean
  select: (i: number) => void
  children: (prayer: number, active: boolean) => ReactNode
}

export function PrayerPager({ index, friday, select, children }: PrayerPagerProps) {
  const pages = prayerPages(friday, index)
  return (
    <PageStrip
      count={pages.length}
      loop
      index={pages.indexOf(index)}
      onChange={(i) => select(pages[i])}
    >
      {(i, active) => children(pages[i], active)}
    </PageStrip>
  )
}
