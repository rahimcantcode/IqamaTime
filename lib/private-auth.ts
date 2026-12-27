'use client'

import { createClient } from '@/lib/supabase'
import { PrayerCheckin } from '@/lib/prayer-checkins'

const SESSION_KEY = 'iqamatime:private-session'
const AUTH_EVENT = 'iqamatime-auth-changed'

export interface PrivateUserSession {
  userId: string
  username: string
  sessionToken: string
}

export type PrivatePrayerCheckin = PrayerCheckin

function normalizeUsername(username: string) {
  return username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '')
}

function readAuthRow(input: unknown): PrivateUserSession {
  if (!input || typeof input !== 'object') throw new Error('Profile login returned no session.')
  const row = input as Record<string, unknown>
  const userId = row.user_id ?? row.out_user_id
  const username = row.username ?? row.out_username
  const sessionToken = row.session_token ?? row.out_session_token
  if (typeof userId !== 'string' || typeof username !== 'string' || typeof sessionToken !== 'string') {
    throw new Error('Profile login returned an invalid session.')
  }
  return { userId, username, sessionToken }
}

async function sha256(value: string) {
  const encoder = new TextEncoder()
  const data = encoder.encode(value)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hashBuffer))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('')
}

export async function hashPrivatePin(username: string, pin: string) {
  return sha256(`${normalizeUsername(username)}:${pin}`)
}

export function getPrivateSession(): PrivateUserSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PrivateUserSession
    if (!parsed.userId || !parsed.username || !parsed.sessionToken) return null
    return parsed
  } catch {
    return null
  }
}

function setPrivateSession(session: PrivateUserSession) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  window.dispatchEvent(new Event(AUTH_EVENT))
}

export function clearPrivateSession() {
  if (typeof window === 'undefined') return
  localStorage.removeItem(SESSION_KEY)
  window.dispatchEvent(new Event(AUTH_EVENT))
}

export function subscribeToPrivateAuth(callback: () => void) {
  window.addEventListener(AUTH_EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(AUTH_EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

export async function createPrivateProfile(username: string, pin: string) {
  const cleanUsername = normalizeUsername(username)

  if (cleanUsername.length < 3 || cleanUsername.length > 24) {
    throw new Error('Username must be 3 to 24 characters.')
  }

  if (!/^\d{4,6}$/.test(pin)) {
    throw new Error('PIN must be 4 to 6 digits.')
  }

  const supabase = createClient()
  const pinHash = await hashPrivatePin(cleanUsername, pin)
  const { data, error, status } = await supabase.rpc('create_app_user', {
    p_username: cleanUsername,
    p_pin_hash: pinHash,
  })

  if (status === 429) throw new Error('Too many signups. Try again in an hour.')
  if (error) throw new Error('Profile service unavailable. Try again shortly.')

  const row = Array.isArray(data) ? data[0] : data
  if (!row) throw new Error('That username is unavailable. Try another one.')
  const session = readAuthRow(row)

  setPrivateSession(session)
  return session
}

export async function loginPrivateProfile(username: string, pin: string) {
  const cleanUsername = normalizeUsername(username)

  if (!cleanUsername || !pin) {
    throw new Error('Username and PIN are required.')
  }

  const supabase = createClient()
  const pinHash = await hashPrivatePin(cleanUsername, pin)
  const { data, error, status } = await supabase.rpc('login_app_user', {
    p_username: cleanUsername,
    p_pin_hash: pinHash,
  })

  if (status === 429) throw new Error('Too many attempts. Try again in 15 minutes.')
  if (error) throw new Error('Profile service unavailable. Try again shortly.')

  const row = Array.isArray(data) ? data[0] : data
  if (!row) throw new Error('Invalid username or PIN.')
  const session = readAuthRow(row)

  setPrivateSession(session)
  return session
}

export async function getPrivateUserSettings(session = getPrivateSession()) {
  if (!session) throw new Error('Not logged in.')
  const supabase = createClient()
  const { data, error } = await supabase.rpc('get_private_user_settings', {
    p_user_id: session.userId,
    p_session_token: session.sessionToken,
  })
  if (error) throw new Error(error.message)
  const row = Array.isArray(data) ? data[0] : data
  return row?.selected_masjid_ids ?? []
}

export async function savePrivateUserSettings(selectedMasjidIds: string[], session = getPrivateSession()) {
  if (!session) throw new Error('Not logged in.')
  const supabase = createClient()
  const { data, error } = await supabase.rpc('save_private_user_settings', {
    p_user_id: session.userId,
    p_session_token: session.sessionToken,
    p_selected_masjid_ids: selectedMasjidIds,
  })
  if (error) throw new Error(error.message)
  const row = Array.isArray(data) ? data[0] : data
  return row?.selected_masjid_ids ?? []
}

export async function getPrivatePrayerCheckins(startDate?: string, endDate?: string, session = getPrivateSession()) {
  if (!session) throw new Error('Not logged in.')
  const supabase = createClient()
  const { data, error } = await supabase.rpc('get_private_prayer_checkins', {
    p_user_id: session.userId,
    p_session_token: session.sessionToken,
    p_start_date: startDate ?? null,
    p_end_date: endDate ?? null,
  })
  if (error) throw new Error(error.message)

  return (data ?? []).map((row: { id: string; prayer_date: string; prayer: PrayerCheckin['prayer']; prayer_label: string; adhan_time?: string; created_at: string; updated_at: string }) => ({
    id: row.id,
    date: row.prayer_date,
    prayer: row.prayer,
    prayerLabel: row.prayer_label,
    adhanTime: row.adhan_time ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  })) as PrivatePrayerCheckin[]
}

export async function savePrivatePrayerCheckin(
  data: Omit<PrayerCheckin, 'id' | 'createdAt' | 'updatedAt'>,
  session = getPrivateSession()
) {
  if (!session) throw new Error('Not logged in.')
  const supabase = createClient()
  const payload = {
    p_user_id: session.userId,
    p_session_token: session.sessionToken,
    p_prayer_date: data.date,
    p_prayer: data.prayer,
    p_prayer_label: data.prayerLabel,
    p_adhan_time: data.adhanTime ?? '',
  }

  const { error: stableError } = await supabase.rpc('save_private_prayer_checkin_v2', payload)

  if (!stableError) return

  const functionMissing = stableError.message?.toLowerCase().includes('function') &&
    stableError.message?.toLowerCase().includes('does not exist')

  if (!functionMissing) throw new Error(stableError.message)

  const { error } = await supabase.rpc('upsert_private_prayer_checkin', payload)
  if (error) throw new Error(error.message)
}

export async function removePrivatePrayerCheckin(date: string, prayer: string, session = getPrivateSession()) {
  if (!session) throw new Error('Not logged in.')
  const supabase = createClient()
  const { error } = await supabase.rpc('delete_private_prayer_checkin', {
    p_user_id: session.userId,
    p_session_token: session.sessionToken,
    p_prayer_date: date,
    p_prayer: prayer,
  })
  if (error) throw new Error(error.message)
}
