import Svg, { Circle, Path, G, Text as DialText } from 'react-native-svg'
import { useEffect, useRef, useState } from 'react'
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

export function Nearby({
  rows,
  save,
  dismiss,
}: {
  rows: Row[]
  save: (ids: string[]) => Promise<boolean>
  dismiss?: () => void
}) {
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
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
      if (!active.current) return
      const ids = nearestMasjids(rows, point)
      if (!(await save(ids))) {
        setNote('Your selection was not saved. Please try again.')
        return
      }
      setNote('Selected ' + ids.length + ' nearby masjids. Adjust your list below.')
    } catch {
      setNote('Could not find nearby DFW masjids. Try a local ZIP or select them below.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <View style={s.card}>
      <View style={s.spread}>
        <Text style={[s.name, s.flex]}>Find 10 nearby masjids</Text>
        {dismiss && <Button label="Close" disabled={busy} onPress={dismiss} />}
      </View>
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
        Coordinates stay on this device. ZIP searches send only your ZIP to Zippopotam.us. Either
        choice replaces your list.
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
      <Dial bearing={bearing ?? dallasBearing} heading={heading ?? 0} />
      <Text style={s.name}>
        {turn === null
          ? 'Clockwise from true north'
          : Math.abs(turn) <= 4
            ? 'Facing Qibla'
            : 'Turn ' + Math.round(Math.abs(turn)) + '° ' + (turn < 0 ? 'left' : 'right')}
      </Text>
      <Text style={[s.note, s.center]}>{note}</Text>
      <Button
        icon="navigation"
        label={bearing === null ? 'Use my location' : 'Update my location'}
        onPress={() => {
          setHeading(null)
          setRetry((x) => x + 1)
        }}
      />
      <Text style={s.note}>Your location stays on this device.</Text>
    </View>
  )
}
function Dial({ bearing, heading }: { bearing: number; heading: number }) {
  return (
    <Svg accessible={false} width="100%" height={255} viewBox="-120 -120 240 240">
      <Circle r="115" fill="#f7f5ea" stroke="#d8c49d" />
      <Circle r="110" fill="none" stroke="#e1d7c1" />
      <G transform={'rotate(' + -heading + ')'}>
        {Array.from({ length: 72 }, (_, i) => (
          <Path
            key={i}
            transform={'rotate(' + i * 5 + ')'}
            d={i % 3 ? 'M0 -106v3' : 'M0 -106v8'}
            stroke={i % 3 ? '#b3b5a2' : '#876530'}
            strokeWidth={i % 3 ? 1 : 1.6}
          />
        ))}
        {['N', 'E', 'S', 'W'].map((letter, i) => (
          <G
            key={letter}
            transform={'rotate(' + i * 90 + ') translate(0 -86) rotate(' + (heading - i * 90) + ')'}
          >
            <DialText
              y="5"
              textAnchor="middle"
              fontSize="14"
              fontWeight="600"
              fill={i ? '#39534a' : '#92601d'}
            >
              {letter}
            </DialText>
          </G>
        ))}
        <Circle r="70" fill="#e4ece1" stroke="#c0d0bf" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <Path
            key={a}
            d="M-21 -21 0 -68 21 -21"
            transform={'rotate(' + a + ')'}
            fill="#f4f6ec"
            stroke="#c0d0bf"
          />
        ))}
        <G transform={'rotate(' + bearing + ')'}>
          <Path d="M0 64 -8 15H8Z" fill="#59776b" />
          <Path d="M0 -74 -15 -19 0 -25 15 -19Z" fill="#9a671d" />
          <Path d="M0 -74 0 -25 15 -19Z" fill="#d6a247" />
        </G>
      </G>
      <Circle r="26" fill="#143e34" stroke="#c89e54" strokeWidth="2" />
      <Path d="M-12 -8 0 -13 12 -8V9L0 14 -12 9Z" fill="#fffcf0" />
      <Path d="M0 -3 12 -8V9L0 14Z" fill="#d9d8c4" />
      <Path d="M-12 -5 0 0 12 -5V-2L0 3 -12 -2Z" fill="#96702e" />
    </Svg>
  )
}
