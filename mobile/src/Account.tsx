import { useEffect, useRef, useState } from 'react'
import { Alert, Platform, Text, TextInput, View } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { digestStringAsync, CryptoDigestAlgorithm } from 'expo-crypto'
import { Button, s } from './ui'
import {
  authenticate,
  deleteOwnProfile,
  loadAccount,
  validSession,
  updatePrayer,
  updateFavorites,
  type Account,
  type Session,
} from './profile'
import { clean, toggle, type History } from './history'

const local = 'iqama.local.prayers.v1',
  favorites = 'iqama.favorites.v1',
  sessionKey = 'iqama.profile.v1'
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }
const read = async (key: string) =>
  Platform.OS === 'web' ? null : SecureStore.getItemAsync(key, options)
async function persist(key: string, value: unknown) {
  if (Platform.OS === 'web') return
  if (value === null) await SecureStore.deleteItemAsync(key, options)
  else await SecureStore.setItemAsync(key, JSON.stringify(value), options)
}
export function useAccount(today: string) {
  const [guestIds, setGuestIds] = useState<string[]>([])
  const [guestLog, setGuestLog] = useState<History>({})
  const [profile, setProfile] = useState<Account | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [login, setLogin] = useState(false)
  const lock = useRef(false)
  const account = profile?.day === today ? profile : null
  const history = session ? (account?.history ?? {}) : guestLog
  const ids = session ? (account?.ids ?? []) : guestIds
  function retryStorage() {
    if (ready) return
    setError('')
    setAttempt((value) => value + 1)
  }
  useEffect(() => {
    let alive = true
    async function init() {
      try {
        const [rawIds, rawLog, stored] = await Promise.all([
          AsyncStorage.getItem(favorites),
          read(local),
          read(sessionKey),
        ])
        if (!alive) return
        const list = JSON.parse(rawIds ?? '[]')
        const user = stored ? validSession(JSON.parse(stored)) : null
        const log = clean(JSON.parse(rawLog ?? '{}'), today)
        if (Array.isArray(list) && list.every((x) => typeof x === 'string')) setGuestIds(list)
        setGuestLog(log)
        setSession(user)
        setReady(true)
      } catch {
        if (alive)
          setError(
            'Cannot read saved data. Unlock your phone and retry. Your saved data has not been changed.',
          )
      }
    }
    void init()
    return () => {
      alive = false
    }
  }, [attempt])
  async function run(job: () => Promise<void>, failure: string) {
    if (lock.current || !ready) return false
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await job()
      return true
    } catch {
      setError(failure)
      return false
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  function sync() {
    if (!session) return
    return run(async () => {
      setProfile(await loadAccount(session, today))
    }, 'Profile unavailable. Retry or log out to use local data.')
  }
  useEffect(() => {
    if (session && ready && !account && !busy && !error) void sync()
  }, [today, session, ready, busy, error, account])
  function signIn(name: string, pin: string, create: boolean) {
    return run(
      async () => {
        const user = await authenticate(name, pin, create, (value) =>
          digestStringAsync(CryptoDigestAlgorithm.SHA256, value),
        )
        await persist(sessionKey, user)
        setSession(user)
        setProfile(null)
        setLogin(false)
      },
      create
        ? 'Could not create the profile. Check your connection or try a different username.'
        : 'Unable to log in. Check your username, PIN and connection.',
    )
  }
  function removeProfile(pin: string) {
    if (!session) return Promise.resolve(false)
    return run(async () => {
      await deleteOwnProfile(session, pin, (value) =>
        digestStringAsync(CryptoDigestAlgorithm.SHA256, value),
      )
      setProfile(null)
      setSession(null)
      try {
        await persist(sessionKey, null)
      } catch {
        setError('Profile deleted. Local sign-out failed. If prompted next time, tap Log out.')
      }
    }, 'Could not confirm deletion. Check your PIN and connection, then retry.')
  }
  function signOut() {
    return run(async () => {
      await persist(sessionKey, null)
      setProfile(null)
      setSession(null)
    }, 'Could not log out securely. Please retry.')
  }
  const blocked = !ready || busy || (!!session && !account)
  async function save(next: string[]) {
    if (blocked) return false
    return run(async () => {
      if (account) {
        await updateFavorites(account.session, next)
        setProfile({ ...account, ids: next })
      } else {
        await AsyncStorage.setItem(favorites, JSON.stringify(next))
        setGuestIds(next)
      }
    }, 'Could not save your favorites. Retry the change.')
  }
  async function check(day: string, index: number, friday = false, adhan = '') {
    if (blocked) return false
    return run(async () => {
      const next = toggle(history, day, index, today)
      if (account) {
        const add = !!(next[day] & (1 << index))
        const isFriday = await updatePrayer(account, day, index, add, friday, adhan)
        const fridays = isFriday
          ? add
            ? [...account.fridays, day]
            : account.fridays.filter((d) => d !== day)
          : account.fridays
        setProfile({ ...account, history: next, fridays })
      } else {
        await persist(local, Object.keys(next).length ? next : null)
        setGuestLog(next)
      }
    }, 'Could not save your prayer. Try again.')
  }
  function clear() {
    if (session || blocked) return
    const erase = () =>
      void run(async () => {
        await persist(local, null)
        setGuestLog({})
      }, 'Unable to clear local data.')
    if (Platform.OS === 'web') {
      if (window.confirm('Clear all local check-ins?')) erase()
      return
    }
    Alert.alert('Clear local progress?', 'This removes all check-ins stored only on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: erase },
    ])
  }
  return {
    history,
    ids,
    session: session ? { username: session.username, userId: session.userId } : null,
    login,
    setLogin,
    ready,
    retryStorage,
    busy,
    blocked,
    error,
    save,
    check,
    signIn,
    signOut,
    removeProfile,
    sync,
    clear,
  }
}
export type Book = ReturnType<typeof useAccount>

function DeleteProfile({ book }: { book: Book }) {
  const [confirming, confirm] = useState(false)
  const [pin, setPin] = useState('')
  if (!confirming)
    return (
      <Button
        icon="trash-2"
        label="Delete profile"
        disabled={book.busy}
        onPress={() => confirm(true)}
      />
    )
  return (
    <View style={{ gap: 10 }}>
      <Text style={s.name}>Permanently delete @{book.session?.username}?</Text>
      <Text style={s.note}>
        This permanently removes your profile, synced favorites and prayer history and ends all
        sessions. Guest data stays on this device. Enter your PIN to confirm.
      </Text>
      <TextInput
        accessibilityLabel="Confirm profile PIN"
        placeholder="Profile PIN"
        placeholderTextColor="#566961"
        style={s.input}
        secureTextEntry
        keyboardType="number-pad"
        autoComplete="off"
        maxLength={6}
        value={pin}
        editable={!book.busy}
        onChangeText={setPin}
      />
      <Button
        label="Keep my profile"
        disabled={book.busy}
        onPress={() => {
          setPin('')
          confirm(false)
        }}
      />
      <Button
        icon="trash-2"
        label="Permanently delete profile"
        disabled={book.busy || !/^\d{4,6}$/.test(pin)}
        onPress={async () => {
          setPin('')
          const removed = await book.removeProfile(pin)
          if (removed && Platform.OS !== 'web')
            Alert.alert(
              'Profile deleted',
              'Your synced data was removed. You are using guest mode.',
            )
        }}
      />
    </View>
  )
}

export function ProfileCard({ book }: { book: Book }) {
  return (
    <View style={s.card}>
      <Text style={s.over}>Private profile</Text>
      <Text style={s.name}>
        {book.session ? '@' + book.session.username : 'Your prayers, your journey'}
      </Text>
      <Text style={s.note}>
        {book.session
          ? 'Your masjid preferences and progress sync with IqamaTime.'
          : 'Log in or create a profile to sync your favorites and check-ins. Guest data stays separate.'}
      </Text>
      {book.session ? (
        <View style={s.spread}>
          <Button
            label="Sync"
            icon="refresh-cw"
            disabled={book.busy}
            onPress={() => void book.sync()}
          />
          <Button
            label="Log out"
            icon="log-out"
            disabled={book.busy}
            onPress={() => void book.signOut()}
          />
        </View>
      ) : (
        <Button
          label="Log in or create a profile"
          disabled={!book.ready}
          onPress={() => book.setLogin(true)}
        />
      )}
      {book.session && <DeleteProfile book={book} key={book.session.userId} />}
    </View>
  )
}
export function Login({ book }: { book: Book }) {
  const [create, mode] = useState(false)
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const valid = /^[a-z0-9_]{3,24}$/i.test(name.trim()) && /^\d{4,6}$/.test(pin)
  return (
    <View style={s.gap}>
      <Text style={s.heading}>My private profile</Text>
      <View style={s.row}>
        {['Log in', 'Create profile'].map((label, i) => (
          <Button
            key={label}
            strong={create === !!i}
            label={label}
            disabled={book.busy}
            onPress={() => {
              mode(!!i)
              setPin('')
            }}
          />
        ))}
      </View>
      <Text style={s.text}>Username</Text>
      <TextInput
        accessibilityLabel="Username"
        style={s.input}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        value={name}
        maxLength={24}
        editable={!book.busy}
        onChangeText={setName}
      />
      <Text style={s.note}>3 to 24 letters, numbers or underscores</Text>
      <Text style={s.text}>PIN</Text>
      <TextInput
        accessibilityLabel="PIN"
        style={s.input}
        keyboardType="number-pad"
        secureTextEntry
        autoComplete="off"
        value={pin}
        maxLength={6}
        editable={!book.busy}
        onChangeText={setPin}
      />
      <Text style={s.note}>Use 4 to 6 digits. Choose a unique PIN and keep it private.</Text>
      {!!book.error && (
        <Text accessibilityRole="alert" style={[s.note, s.warn]}>
          {book.error}
        </Text>
      )}
      <Button
        strong
        disabled={book.busy || !valid}
        label={book.busy ? 'Please wait…' : create ? 'Create my profile' : 'Sign in'}
        onPress={() => {
          void book.signIn(name, pin, create)
          setPin('')
        }}
      />
      <Text style={s.note}>
        No email or phone number needed. This preview connects to your real IqamaTime profile.
      </Text>
    </View>
  )
}
