'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import * as Dialog from '@radix-ui/react-dialog'
import { List, Map as MapIcon, Navigation, X } from 'lucide-react'
import { discoveryRows, type Place } from '@/lib/discovery'
import { dallasDate } from '@/lib/dallas-date'
import type { MasjidWithPrayers, PrayerMeta } from '@/types'
import catalog from '@/data/dfw.json'

const MapView = dynamic(() => import('./masjid-map'), {
  ssr:false, loading: () => <p role="status" className="map-frame p-5">Loading map…</p>,
})

interface Props {
  rows: MasjidWithPrayers[]
  prayer: PrayerMeta
  now: Date
}

export default function Discovery(props: Props) {
  return <Dialog.Root>
    <Dialog.Trigger className="action" disabled={!props.rows.length}><MapIcon size={17}/> Map</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30"/>
      <Dialog.Content className="discovery">
        <Explorer {...props}/>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}

const addresses = new Map(catalog.map(item => [item.name,item.street]))

function Explorer({rows, prayer, now}: Props) {
  const [query, search] = useState('')
  const [list, setList] = useState(false)
  const [selected, select] = useState('')
  const term = query.trim().toLowerCase()
  const stamp = Math.floor(now.getTime()/60000)*60000
  const places = useMemo(() => discoveryRows(rows, prayer.key, new Date(stamp))
    .filter(({row}) => (row.name+' '+row.city).toLowerCase().includes(term)), [rows, prayer.key, stamp, term])
  const mapped = useMemo(() => places.filter(place => place.point), [places])
  const chosen = places.find(place => place.row.id === selected)
  const inList = list || !mapped.length
  return <>
    <header className="flex items-center justify-between gap-3">
      <Dialog.Title className="heading">Discover</Dialog.Title>
      <div className="flex gap-2">
        {mapped.length > 0 && <button className="action" onClick={() => setList(!list)}>
          {inList ? <><MapIcon size={17}/> Map</> : <><List size={17}/> List</>}
        </button>}
        <Dialog.Close className="round-btn" aria-label="Close discovery"><X size={19}/></Dialog.Close>
      </div>
    </header>
    <input type="search" aria-label="Search masjids or cities" placeholder="Search masjid or city"
      className="w-full rounded-xl border border-stone-300 bg-white p-3" value={query}
      onChange={e => {search(e.target.value); select('')}}/>
    <Dialog.Description className="muted">{prayer.displayName} {prayer.key === 'jummah' ? 'services' : 'iqama'} · {inList ? places.length : mapped.length} masjids {inList ? '' : 'on map'}</Dialog.Description>
    {inList ? <div className="min-h-0 flex-1 overflow-y-auto">
      {!places.length && <p role="status">{term ? 'No matches. Try another city.' : 'Masjid listings are unavailable.'}</p>}
      {places.map(place => <div key={place.row.id}>
        <button className="library-row w-full text-left" aria-expanded={selected === place.row.id}
          onClick={() => select(selected === place.row.id ? '' : place.row.id)}>
          <div className="flex-1">{place.row.name}<p className="muted">{place.row.city}</p></div>
          <strong className={place.time === 'Past' ? 'past-label' : undefined}>{place.time}</strong>
        </button>
        {chosen === place && <Profile place={chosen} now={now} prayer={prayer}/>}
      </div>)}
    </div> : <>
      <MapView places={mapped} selected={selected} onSelect={select} onList={() => setList(true)}/>
      {chosen?.point ? <Profile key={selected} place={chosen} now={now} prayer={prayer}/> :
        <p className="muted py-1">Tap a group to zoom in or a time to see a masjid. {mapped.length !== places.length && 'Some locations are list only.'}</p>}
    </>}
  </>
}

function Profile({place, now, prayer}: {place: Place, now: Date, prayer: PrayerMeta}) {
  const {row, point, time} = place
  const t = row.prayer_times
  const friday = prayer.key === 'jummah'
  const venue = friday && row.friday_venue || addresses.get(row.name)
  const destination = point?.join(',') || [venue || row.name,row.city,'TX'].join(', ')
  const today = dallasDate(now)
  return <section className="place-sheet">
    <div className="flex justify-between gap-3">
      <h3 className="font-bold">{row.name}</h3><strong className={time === 'Past' ? 'past-label' : 'shrink-0'}>{time}</strong>
    </div>
    <p className="muted">{[venue,row.city].filter(Boolean).join(', ')}</p>
    {friday && <p className="muted">{row.friday_kind ?? 'Service'} {row.friday_note}</p>}
    <div className="mt-3 flex gap-2">
      <a className="action primary flex-1" href={'https://maps.apple.com/?daddr='+encodeURIComponent(destination)} target="_blank" rel="noopener noreferrer"><Navigation size={16}/> Directions</a>
      <a className="action flex-1" href={row.website_url} target="_blank" rel="noopener noreferrer">Website</a>
    </div>
    <details>
      <summary className="cursor-pointer pt-3 pb-2 text-sm font-semibold">Today’s schedule</summary>
      {t?.date === today ? (['fajr','dhuhr','asr','maghrib','isha'] as const).map(key =>
        <p key={key} className="flex justify-between border-t border-stone-200 py-2 text-sm capitalize">
          {key}<strong>{t[key] || 'Verify'}</strong>
        </p>) : <p className="muted">Check the masjid website for today’s times.</p>}
      {t?.friday_date === today && !row.friday_conflict && <p className="muted">Jumu’ah · {row.friday_kind || 'Service'} · {[t.jummah1,t.jummah2,t.jummah3].filter(Boolean).join(' · ')}</p>}
    </details>
  </section>
}
