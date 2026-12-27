import { useRef, useState } from 'react'
import { View, Text } from 'react-native'
import MapView, { Marker, type Region } from 'react-native-maps'
import { mapPoint } from '../../lib/discovery'
import { Button, forest, s } from './ui'
import type { Row } from './feed'

type Entry = { row: Row; time: string }
const initialRegion = {
  latitude: 32.91,
  longitude: -96.94,
  latitudeDelta: 0.95,
  longitudeDelta: 1.5,
}
export function PlacesMap({ items, choose }: { items: Entry[]; choose: (row: Row) => void }) {
  const map = useRef<MapView>(null)
  const [region, set] = useState<Region>(initialRegion)
  const [id, select] = useState('')
  const current = items.find((item) => item.row.id === id)
  const clusters = new Map<string, Entry[]>()
  for (const item of items) {
    const point = mapPoint(item.row.name)
    if (!point) continue
    const cell =
      region.latitudeDelta < 0.01
        ? item.row.id
        : [
            Math.floor((point[0] * 9) / region.latitudeDelta),
            Math.floor((point[1] * 6) / region.longitudeDelta),
          ].join(':')
    clusters.set(cell, [...(clusters.get(cell) ?? []), item])
  }
  return (
    <View style={s.gap}>
      <MapView
        ref={map}
        style={{ height: 300, borderRadius: 18 }}
        initialRegion={initialRegion}
        onRegionChangeComplete={set}
      >
        {[...clusters].map(([key, list]) => {
          const { row, time } = list[0]
          const [latitude, longitude] = mapPoint(row.name)!
          const group = list.length > 1
          const selected = !group && row.id === id
          return (
            <Marker
              key={key + row.id + list.length}
              coordinate={{ latitude, longitude }}
              onPress={() => {
                if (group) {
                  map.current?.animateToRegion(
                    {
                      latitude,
                      longitude,
                      latitudeDelta: region.latitudeDelta / 3,
                      longitudeDelta: region.longitudeDelta / 3,
                    },
                    260,
                  )
                } else select(row.id)
              }}
            >
              <View
                style={{
                  backgroundColor: selected ? '#946127' : forest,
                  borderRadius: 20,
                  paddingHorizontal: 8,
                  paddingVertical: 7,
                  borderColor: 'white',
                  borderWidth: 2,
                }}
              >
                <Text style={[s.label, s.white, { fontSize: 12 }]}>
                  {group ? list.length : time}
                </Text>
              </View>
            </Marker>
          )
        })}
      </MapView>
      {current ? (
        <View style={s.card}>
          <View style={s.spread}>
            <Text style={[s.name, s.flex]}>{current.row.name}</Text>
            <Text style={s.label}>{current.time}</Text>
          </View>
          <Text style={s.note}>{current.row.city}</Text>
          <Button label="Today’s schedule and directions" onPress={() => choose(current.row)} />
        </View>
      ) : (
        <Text style={s.note}>
          {items.length} on map · Tap a group to zoom in or a time to see a masjid. Some locations
          are list only.
        </Text>
      )}
    </View>
  )
}
