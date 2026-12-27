'use client'

import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet.markercluster'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import type { Place } from '@/lib/discovery'

interface Props {
  places: Place[]
  selected: string
  onSelect: (id: string) => void
  onList: () => void
}

export default function MasjidMap({ places, selected, onSelect, onList }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const view = useRef<L.Map | null>(null)
  const boundsKey = useRef('')
  const markers = useRef(new Map<string,L.Marker>())

  useEffect(() => {
    if (!host.current) return
    const map = L.map(host.current, { attributionControl: false, zoomControl: false, maxZoom: 19, minZoom: 7, zoomSnap: 0.25, zoomDelta: 1 })
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19})
      .on('tileload', () => setReady(true))
      .on('tileerror', () => setFailed(true)).addTo(map)
    L.control.attribution({prefix:false}).addTo(map)
      .addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors')
    L.control.zoom({position:'topright'}).addTo(map)
    view.current = map
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(host.current)
    return () => {
      observer.disconnect()
      tiles.off('tileerror').off('tileload')
      map.remove()
      boundsKey.current = ''
      view.current = null
    }
  }, [])

  useEffect(() => {
    const map = view.current
    if (!map) return
    const group = L.markerClusterGroup({
      maxClusterRadius: 52, showCoverageOnHover: false, animate: false, spiderfyDistanceMultiplier: 2,
      iconCreateFunction: cluster => L.divIcon({
        html: String(cluster.getChildCount()), className: 'place-count', iconSize: [44,44],
      }),
    })
    const pins = new Map<string,L.Marker>()
    for (const {row, time, point} of places) {
      if (!point) continue
      const tag = document.createElement('span')
      if (time === 'Past') tag.className = 'past-label'
      tag.textContent = time.replace(/\s*[AP]M$/i,'')
      const marker = L.marker(point, {
        title: row.name + ' · ' + time,
        icon: L.divIcon({html:tag, className:'place-pin', iconSize:[64,44]}),
      }).on('click', () => onSelect(row.id))
      pins.set(row.id,marker)
      group.addLayer(marker)
    }
    markers.current = pins
    map.addLayer(group)
    const key = Array.from(pins.keys()).sort().join('|')
    if (key !== boundsKey.current) {
      map.fitBounds(group.getBounds(), {padding:[32,32], maxZoom:14, animate:false})
      boundsKey.current = key
    }
    return () => { group.remove(); pins.clear() }
  }, [places, onSelect])

  useEffect(() => {
    const cleanups: (() => void)[] = []
    for (const [id,marker] of markers.current) {
      const chosen = selected === id
      marker.setZIndexOffset(chosen ? 1000 : 0)
      const update = () => { marker.getElement()?.classList.toggle('chosen',chosen) }
      update()
      marker.on('add', update)
      cleanups.push(() => marker.off('add', update))
    }
    return () => cleanups.forEach(fn => fn())
  }, [selected,places])

  return <div className="map-frame">
    <div ref={host} role="region" aria-label="Masjid map. Select a time or zoom into a numbered group." className="h-full"/>
    {!ready && !failed && <p role="status" className="action tile-error text-center">Loading streets…</p>}
    {failed && <button className="action tile-error" onClick={onList}>Map incomplete · View list</button>}
  </div>
}
