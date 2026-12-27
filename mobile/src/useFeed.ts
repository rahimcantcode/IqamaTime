import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { current, load, restore, type Snapshot } from './feed'
import { dallasDate } from '../../lib/dallas-date'

const key = 'iqama.public.v1'
export function useFeed() {
  const [now, setNow] = useState(() => new Date())
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [busy, setBusy] = useState(true)
  const [storageIssue, setStorageIssue] = useState(false)
  const [offline, setOffline] = useState(false)
  const latest = useRef<Snapshot | null>(null)
  const running = useRef(false)
  const refresh = useCallback(async () => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      if (!latest.current) {
        const saved = restore(await AsyncStorage.getItem(key).catch(() => null), new Date())
        latest.current = saved
        if (saved) setSnapshot(saved)
      }
      const live = await load(undefined, undefined, latest.current)
      latest.current = live
      setSnapshot(live)
      setOffline(false)
      try {
        await AsyncStorage.setItem(key, JSON.stringify(live))
        setStorageIssue(false)
      } catch {
        setStorageIssue(true)
      }
    } catch {
      setOffline(true)
      setSnapshot(latest.current ? { ...latest.current, source: 'saved' } : null)
    } finally {
      setNow(new Date())
      setBusy(false)
      running.current = false
    }
  }, [])
  useEffect(() => {
    let last = 0,
      date = ''
    const tick = () => {
      const t = new Date()
      setNow(t)
      if (dallasDate(t) !== date || +t - last >= 300000) {
        date = dallasDate(t)
        last = +t
        void refresh()
      }
    }
    tick()
    const timer = setInterval(() => {
      if (AppState.currentState !== 'background') tick()
    }, 15000)
    const listener = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        last = 0
        tick()
      }
    })
    return () => {
      listener.remove()
      clearInterval(timer)
    }
  }, [refresh])
  return { now, snapshot: current(snapshot, now), busy, offline, storageIssue, refresh }
}
export type FeedState = ReturnType<typeof useFeed>
