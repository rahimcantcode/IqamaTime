import { useEffect, useRef, useState } from 'react'
import { Alert, Platform, Pressable, Text, View } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import { ALL_PRAYERS } from '../../lib/prayer-utils'
import { art, Button, forest, Hero, Icon, muted, s, sage } from './ui'
import { clean, days, streak, toggle, type History } from './history'
import { nextFriday } from '../../lib/friday'
const key = 'iqama.local.prayers.v1'
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }

export function Progress({ today }: { today: string }) {
  const [history, setHistory] = useState<History>({})
  const [date, setDate] = useState(today)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  useEffect(() => {
    let mounted = true
    async function read() {
      const raw = Platform.OS === 'web' ? null : await SecureStore.getItemAsync(key, options)
      if (mounted) {
        setHistory(clean(raw ? JSON.parse(raw) : {}, today))
        setDate(today)
        setLoaded(true)
      }
    }
    void read().catch(() =>
      setError('Private progress could not be opened. Unlock the phone and try again.'),
    )
    return () => {
      mounted = false
    }
  }, [today])
  async function write(next: History) {
    if (pending.current || !loaded) return
    pending.current = true
    setBusy(true)
    try {
      if (Platform.OS !== 'web') {
        if (Object.keys(next).length) await SecureStore.setItemAsync(key, JSON.stringify(next), options)
        else await SecureStore.deleteItemAsync(key, options)
      }
      setHistory(next)
      setError('')
    } catch {
      setError('Could not save your change. Please try again.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  const week = days(today, 7).reverse()
  const done = (i: number) => !!((history[date] ?? 0) & (1 << i))
  return (
    <>
      <Text style={s.title}>Progress</Text>
      <Text style={s.note}>Private masjid check-ins · Dallas time</Text>
      {!!error && <Text style={[s.text, s.warn]}>{error}</Text>}
      {loaded && (
        <>
          <Hero source={art.door}>
            <Text style={[s.over, { color: '#F7DFA8' }]}>Current streak</Text>
            <Text style={[s.title, s.white]}>
              {streak(history, today)} {streak(history, today) === '1' ? 'day' : 'days'}
            </Text>
            <Text style={[s.text, s.white]}>One masjid prayer counts.</Text>
          </Hero>
          <View style={[s.row, { gap: 4 }]}>
            {week.map((day) => {
              const d = new Date(day + 'T12:00:00Z'),
                selected = day === date
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={day}
                  accessibilityState={{ selected }}
                  onPress={() => setDate(day)}
                  style={[
                    s.flex,
                    {
                      alignItems: 'center',
                      paddingVertical: 10,
                      gap: 6,
                      backgroundColor: selected ? forest : sage,
                      borderRadius: 16,
                    },
                  ]}
                >
                  <Text style={[s.note, selected && s.white]}>
                    {d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'America/Chicago' })}
                  </Text>
                  <Text style={[s.name, selected && s.white]}>{d.getUTCDate()}</Text>
                  <View
                    style={{
                      height: 5,
                      width: 5,
                      borderRadius: 3,
                      backgroundColor: history[day] ? (selected ? '#F4D495' : forest) : 'transparent',
                    }}
                  />
                </Pressable>
              )
            })}
          </View>
          <View style={s.spread}>
            <Text style={s.heading}>{date === today ? 'Today' : date}</Text>
            <Text style={s.name}>{ALL_PRAYERS.filter((_, i) => done(i)).length} / 5</Text>
          </View>
          <View style={s.panel}>
            {ALL_PRAYERS.map((p, i) => (
              <Pressable
                key={p.key}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: done(i) }}
                disabled={busy}
                onPress={() => void write(toggle(history, date, i, today))}
                style={[s.item, s.spread, done(i) && { backgroundColor: sage }]}
              >
                <Text style={s.name}>
                  {i === 1 && date === nextFriday(date) ? 'Dhuhr / Jumu’ah' : p.displayName}
                </Text>
                <Icon
                  name={done(i) ? 'check-circle' : 'circle'}
                  color={done(i) ? forest : muted}
                  size={23}
                />
              </Pressable>
            ))}
          </View>
          <Text style={s.note}>
            {Platform.OS === 'web'
              ? 'Preview only. Check-ins disappear when you leave this tab.'
              : 'Stored in this iPhone’s Keychain for up to 90 days of history. These check-ins do not sync to your web profile.'}
          </Text>
          {!!Object.keys(history).length && (
            <Button
              label="Clear local progress"
              disabled={busy}
              onPress={() =>
                Alert.alert(
                  'Clear local progress?',
                  'This removes all prayer check-ins saved by this app on this phone.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Clear', style: 'destructive', onPress: () => void write({}) },
                  ],
                )
              }
            />
          )}
        </>
      )}
    </>
  )
}
