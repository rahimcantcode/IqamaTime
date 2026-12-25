import { nextFriday } from '@/lib/friday'
import type { MasjidWithPrayers } from '@/types'

export default function FridayTimes({rows, extra, today}: {rows: MasjidWithPrayers[], extra: MasjidWithPrayers[], today: string}) {
  const date = new Date(nextFriday(today) + 'T12:00:00Z')
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Chicago' })
  return <details className="mx-5 mb-3 rounded-2xl border border-[#e1dfd7] bg-white px-4 text-sm text-[#22352a]">
    <summary className="cursor-pointer py-3 font-semibold">Jumu’ah · Friday, {date}</summary>
    <p className="pb-2 text-xs text-[#506355]">Follow each link to confirm the khutbah and prayer start before leaving.</p>
    <ul className="divide-y divide-[#e1dfd7]">
      {rows.map(row => {
        const t = row.prayer_times
        const times = [t?.jummah1,t?.jummah2,t?.jummah3].filter(Boolean)
        return <li key={row.id} className="flex items-center justify-between gap-2 py-3">
          <div><a className="underline underline-offset-4" href={row.website_url} target="_blank" rel="noopener noreferrer">{row.name}</a>
            {row.friday_note && <p className="mt-1 text-xs text-amber-800">{row.friday_note}</p>}
            {row.friday_venue && <p className="mt-1 text-xs">{row.friday_venue}</p>}
          </div>
          <div className="shrink-0 text-right text-xs font-medium tabular-nums">
            {times.length > 0 && <p className="text-[#506355]">{row.friday_kind ?? 'Service'}</p>}
            {times.length ? times.map(time => <div key={time}>{time}</div>) : 'Check website'}
            {t?.friday_date && t.friday_date !== today && <span className="text-amber-800">From {t.friday_date}</span>}
          </div>
        </li>
      })}
    </ul>
    {extra.length > 0 && <details className="border-t border-[#e1dfd7] pb-2">
      <summary className="cursor-pointer py-3 font-medium">More Friday prayers in DFW ({extra.length})</summary>
      <p className="mb-2 text-xs text-[#506355]">These masjids publish Friday times. Daily iqamas are unavailable, so they are outside your nearby list.</p>
      {extra.map(row => {
        const t = row.prayer_times
        const starts = [t?.jummah1,t?.jummah2,t?.jummah3].filter(Boolean)
        return <div key={row.id} className="flex items-center justify-between gap-3 py-2">
          <div><a className="underline underline-offset-4" href={row.website_url} target="_blank" rel="noopener noreferrer">{row.name}</a>
            <p className="mt-1 text-xs">{row.city}</p>
            {row.friday_note && <p className="text-xs text-amber-800">{row.friday_note}</p>}
          </div>
          <div className="shrink-0 text-right text-xs tabular-nums">
            {starts.length ? <>{row.friday_kind}{starts.map(t => <p key={t}>{t}</p>)}</> : 'Check website'}
            {t?.friday_date && t.friday_date !== today && <p className="text-amber-800">From {t.friday_date}</p>}
          </div>
        </div>
      })}
    </details>}
  </details>
}
