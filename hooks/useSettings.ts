'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { AppSettings } from '@/types'
import {
  getPrivateSession,
  getPrivateUserSettings,
  savePrivateUserSettings,
  subscribeToPrivateAuth,
} from '@/lib/private-auth'

function storageKey() {
  return 'iqamatime:settings:' + (getPrivateSession()?.userId ?? 'guest')
}

const DEFAULT_SETTINGS: AppSettings = {
  selectedMasjidIds: [], // empty = show all
  theme: 'dark',
}

export function useSettings() {
  const readLocalSettings = useCallback((): AppSettings => {
    if (typeof window === 'undefined') return DEFAULT_SETTINGS
    try {
      const raw = localStorage.getItem(storageKey())
      if (raw) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
      }
    } catch {}
    return DEFAULT_SETTINGS
  }, [])

  const [settings, setSettings] = useState<AppSettings>(readLocalSettings)
  const [loaded, setLoaded] = useState(false)
  const [requiresLogin, setRequiresLogin] = useState(false)

  const revision = useRef(0)
  const persistSettings = useCallback(async (next: AppSettings) => {
    try {
      localStorage.setItem(storageKey(), JSON.stringify(next))
    } catch {}

    const session = getPrivateSession()
    if (session) {
      try {
        await savePrivateUserSettings(next.selectedMasjidIds, session)
      } catch {}
    }
  }, [])

  const syncPrivateSettings = useCallback(async () => {
    const ticket = ++revision.current
    const session = getPrivateSession()
    if (!session) {
      setSettings(readLocalSettings())
      setLoaded(true)
      return
    }

    try {
      const selectedMasjidIds = await getPrivateUserSettings(session)
      if (ticket !== revision.current) return
      const next = { ...DEFAULT_SETTINGS, selectedMasjidIds }
      setSettings(next)
      if (localStorage.getItem(storageKey()) !== JSON.stringify(next)) localStorage.setItem(storageKey(), JSON.stringify(next))
    } catch {
      if (ticket === revision.current) setSettings(readLocalSettings())
    } finally {
      setLoaded(true)
    }
  }, [readLocalSettings])

  useEffect(() => {
    const timer = window.setTimeout(syncPrivateSettings, 0)
    const unsubscribe = subscribeToPrivateAuth(syncPrivateSettings)
    return () => { window.clearTimeout(timer); unsubscribe() }
  }, [syncPrivateSettings])

  const updateSettings = useCallback((updates: Partial<AppSettings>) => {
    const session = getPrivateSession()
    if (!session && updates.selectedMasjidIds !== undefined) {
      setRequiresLogin(true)
      return
    }

    setSettings(prev => {
      const next = { ...prev, ...updates }
      persistSettings(next)
      return next
    })
  }, [persistSettings])

  const toggleMasjid = useCallback((masjidId: string) => {
    const session = getPrivateSession()
    if (!session) {
      setRequiresLogin(true)
      return
    }

    setSettings(prev => {
      const ids = prev.selectedMasjidIds
      const nextIds = ids.includes(masjidId)
        ? ids.filter(id => id !== masjidId)
        : [...ids, masjidId]
      const next = { ...prev, selectedMasjidIds: nextIds }
      persistSettings(next)
      return next
    })
  }, [persistSettings])

  const chooseMasjids = useCallback(async (selectedMasjidIds: string[]) => {
    const session = getPrivateSession()
    const ticket = ++revision.current
    if (session) {
      try { await savePrivateUserSettings(selectedMasjidIds, session) }
      catch { throw Error('Unable to save your list. Sign in again or retry.') }
    }
    if (ticket !== revision.current || session?.userId !== getPrivateSession()?.userId) {
      throw Error('Profile changed. Try again.')
    }
    const next = { ...settings, selectedMasjidIds }
    try { localStorage.setItem(storageKey(), JSON.stringify(next)) }
    catch { if (!session) throw Error('Allow browser storage to save your list.') }
    setSettings(next)
  }, [settings])

  const clearLoginRequirement = useCallback(() => setRequiresLogin(false), [])

  return {
    settings,
    chooseMasjids,
    updateSettings,
    toggleMasjid,
    loaded,
    requiresLogin,
    clearLoginRequirement,
    syncPrivateSettings,
  }
}
