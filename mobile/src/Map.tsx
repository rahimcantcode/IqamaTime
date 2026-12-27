import MapView, { Marker } from 'react-native-maps'
import { mapPoint } from '../../lib/discovery'
import { forest } from './ui'
import type { Row } from './feed'

export function PlacesMap({
  items,
  choose,
}: {
  items: { row: Row; time: string }[]
  choose: (row: Row) => void
}) {
  return (
    <MapView
      style={{ height: 290, borderRadius: 18 }}
      initialRegion={{ latitude: 32.91, longitude: -96.94, latitudeDelta: 0.95, longitudeDelta: 1.5 }}
    >
      {items.map(({ row, time }) => {
        const point = mapPoint(row.name)
        return (
          point && (
            <Marker
              key={row.id}
              coordinate={{ latitude: point[0], longitude: point[1] }}
              pinColor={forest}
              title={row.name}
              description={time + ' · Tap for schedule'}
              onCalloutPress={() => choose(row)}
            />
          )
        )
      })}
    </MapView>
  )
}
