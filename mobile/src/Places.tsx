import { useEffect, useState } from 'react'
import { AppState, Platform, Text, TextInput, View } from 'react-native'
import * as Location from 'expo-location'
import { dallasBearing, directionLabel, qiblaBearing, turnAngle } from '../../lib/qibla'
import { nearestMasjids, type Point } from '../../lib/nearby'
import { readJSON, type Row } from './feed'
import { Button, forest, Icon, s, sage } from './ui'

async function locate(): Promise<Point> {
  if (!(await Location.requestForegroundPermissionsAsync()).granted)
    throw Error('Location permission is off.')
  const fix = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
  return { latitude: fix.coords.latitude, longitude: fix.coords.longitude }
}
async function timeout<T>(task: Promise<T>) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('Location timed out')), 18000)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

export function Nearby({ rows, save }: { rows: Row[]; save: (ids: string[]) => void }) {
  const [zip, setZip] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  async function select(useGPS: boolean) {
    setBusy(true)
    setNote('')
    try {
      let point: Point
      if (useGPS) point = await timeout(locate())
      else {
        const data = (await readJSON('https://api.zippopotam.us/us/' + zip)) as {
          places: { latitude: string; longitude: string }[]
        }
        point = {
          latitude: Number(data.places[0].latitude),
          longitude: Number(data.places[0].longitude),
        }
      }
      save(nearestMasjids(rows, point))
      setNote('Selected the 10 closest masjids. Adjust your list below.')
    } catch {
      setNote('Could not find nearby DFW masjids. Try a local ZIP or select them below.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <View style={s.card}>
      <Text style={s.name}>Find 10 nearby masjids</Text>
      <Button
        icon="navigation"
        label={busy ? 'Finding masjids…' : 'Use my location'}
        disabled={busy || !rows.length}
        onPress={() => void select(true)}
      />
      <View style={s.row}>
        <TextInput
          accessibilityLabel="DFW ZIP code"
          keyboardType="number-pad"
          maxLength={5}
          value={zip}
          onChangeText={setZip}
          placeholder="DFW ZIP code"
          style={[s.input, s.flex]}
        />
        <Button
          label="Use ZIP"
          disabled={busy || !/^\d{5}$/.test(zip) || !rows.length}
          onPress={() => void select(false)}
        />
      </View>
      <Text style={s.note}>
        Coordinates stay on this device. ZIP searches send only your ZIP to Zippopotam.us. Either choice
        replaces your list.
      </Text>
      {!!note && (
        <Text accessibilityLiveRegion="polite" style={s.text}>
          {note}
        </Text>
      )}
    </View>
  )
}

export function Compass() {
  const [bearing, setBearing] = useState<number | null>(null)
  const [heading, setHeading] = useState<number | null>(null)
  const [note, setNote] = useState('Finding your location…')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let alive = true
    let sub: Location.LocationSubscription | undefined
    const run = async () => {
      try {
        const point = await timeout(locate())
        if (!alive) return
        const angle = qiblaBearing(point)
        if (angle === null) throw Error()
        setBearing(angle)
        setNote('Hold the phone flat. Move it in a figure eight to calibrate.')
        if (Platform.OS === 'web') {
          setNote('Use this bearing with a true north compass.')
          return
        }
        const watch = await Location.watchHeadingAsync(
          (h) => {
            if (!alive) return
            const good = h.accuracy >= 2 && h.trueHeading >= 0 && h.trueHeading <= 360
            setHeading(good ? h.trueHeading : null)
            setNote(
              good
                ? 'Keep the phone level and away from metal.'
                : 'Waiting for true north. Move your phone in a figure eight.',
            )
          },
          () => {
            if (alive) {
              setHeading(null)
              setNote('Compass unavailable. Use the true bearing below.')
            }
          },
        )
        if (alive) sub = watch
        else watch.remove()
      } catch {
        if (alive)
          setNote('Live direction unavailable. Check location access or use a true north compass.')
      }
    }
    void run()
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        alive = false
        sub?.remove()
        setHeading(null)
      }
      if (state === 'active' && !alive) setRetry((x) => x + 1)
    })
    return () => {
      alive = false
      sub?.remove()
      listener.remove()
    }
  }, [retry])
  const turn = bearing !== null && heading !== null ? turnAngle(bearing, heading) : null
  return (
    <View style={[s.card, { alignItems: 'center', paddingVertical: 24, gap: 20 }]}>
      <Text style={s.over}>{bearing === null ? 'Dallas reference' : 'Your Qibla'}</Text>
      <Text style={s.title}>{directionLabel(bearing ?? dallasBearing)}</Text>
      <View
        style={{
          borderWidth: 2,
          borderColor: forest,
          width: 218,
          height: 218,
          borderRadius: 109,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: sage,
        }}
      >
        <Text style={[s.name, { position: 'absolute', top: 10 }]}>{turn === null ? 'N' : '↑'}</Text>
        <View style={{ transform: [{ rotate: (turn ?? bearing ?? dallasBearing) + 'deg' }] }}>
          <Icon name="arrow-up" size={104} color={forest} />
        </View>
      </View>
      <Text style={s.name}>
        {turn === null
          ? 'Clockwise from true north'
          : Math.abs(turn) < 4
            ? 'Facing Qibla'
            : 'Turn ' + Math.round(Math.abs(turn)) + '° ' + (turn < 0 ? 'left' : 'right')}
      </Text>
      <Text style={[s.note, s.center]}>{note}</Text>
      {turn === null && (
        <Button
          label="Try again"
          onPress={() => {
            setBearing(null)
            setRetry((x) => x + 1)
          }}
        />
      )}
    </View>
  )
}
