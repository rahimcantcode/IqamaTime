import { ALL_PRAYERS } from '../../lib/prayer-utils'
import { clean, days, type History } from './history'

// Supabase public client identifier only. The existing RPCs authorize each session.
const endpoint = 'https://hcxsqpbtdbvwtwduxklb.supabase.co/rest/v1/rpc/'
const apikey = 'sb_publishable_h1fO4s1KwA2fZIBgtcdp_A_aJJXaIKw'
type Method =
  | 'login_app_user'
  | 'create_app_user'
  | 'get_private_user_settings'
  | 'save_private_user_settings'
  | 'get_private_prayer_checkins'
  | 'save_private_prayer_checkin_v2'
  | 'delete_own_profile'
  | 'delete_private_prayer_checkin'
export type Session = { username: string; userId: string; sessionToken: string }
export type Account = {
  session: Session
  history: History
  ids: string[]
  fridays: string[]
  day: string
}
async function rpc(name: Method, body: Record<string, unknown>) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 12000)
  try {
    const r = await fetch(endpoint + name, {
      method: 'POST',
      headers: { apikey, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      credentials: 'omit',
      redirect: 'error',
      signal: controller.signal,
      body: JSON.stringify(body),
    })
    if (!r.ok || (r.url && r.url !== endpoint + name)) throw Error('Profile request failed')
    const text = await r.text()
    if (text.length > 512000) throw Error('Profile too large')
    return text ? JSON.parse(text) : null
  } finally {
    clearTimeout(timeout)
  }
}
export function validSession(s: Session) {
  if (
    !s ||
    typeof s.username !== 'string' ||
    !/^[a-z0-9_]{3,24}$/.test(s.username) ||
    typeof s.userId !== 'string' ||
    !s.userId ||
    typeof s.sessionToken !== 'string' ||
    !s.sessionToken
  )
    throw Error('Invalid session')
  return s
}
const params = (s: Session) => ({ p_user_id: s.userId, p_session_token: s.sessionToken })
export async function authenticate(
  username: string,
  pin: string,
  create: boolean,
  digest: (value: string) => Promise<string>,
) {
  const user = username.trim().toLowerCase()
  if (!/^[a-z0-9_]{3,24}$/.test(user) || !/^\d{4,6}$/.test(pin)) throw Error('Invalid format')
  const value = await rpc(create ? 'create_app_user' : 'login_app_user', {
    p_username: user,
    p_pin_hash: await digest(user + ':' + pin),
  })
  const row = Array.isArray(value) ? value[0] : value
  return validSession({
    userId: row.user_id ?? row.out_user_id,
    username: row.username ?? row.out_username,
    sessionToken: row.session_token ?? row.out_session_token,
  })
}
export async function deleteOwnProfile(
  session: Session,
  pin: string,
  digest: (value: string) => Promise<string>,
) {
  validSession(session)
  if (!/^\d{4,6}$/.test(pin)) throw Error('Invalid PIN')
  const ok = await rpc('delete_own_profile', {
    ...params(session),
    p_pin_hash: await digest(session.username + ':' + pin),
  })
  if (ok !== true) throw Error('Deletion was not confirmed')
}
export async function loadAccount(session: Session, today: string): Promise<Account> {
  const [settings, rows] = await Promise.all([
    rpc('get_private_user_settings', params(session)),
    rpc('get_private_prayer_checkins', {
      ...params(session),
      p_start_date: days(today, 90)[89],
      p_end_date: today,
    }),
  ])
  const ids = (Array.isArray(settings) ? settings[0] : settings)?.selected_masjid_ids ?? []
  if (!Array.isArray(ids) || !ids.every((i) => typeof i === 'string') || !Array.isArray(rows))
    throw Error('Invalid profile')
  const history: History = {},
    fridays: string[] = []
  for (const row of rows) {
    const date = row.prayer_date
    if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date)) continue
    const friday = row.prayer === 'jummah' && new Date(date + 'T12:00:00Z').getUTCDay() === 5
    const index = friday ? 1 : ALL_PRAYERS.findIndex((p) => p.key === row.prayer)
    if (index < 0) continue
    if (friday) fridays.push(date)
    history[date] = (history[date] ?? 0) | (1 << index)
  }
  return { session, day: today, ids, history: clean(history, today), fridays }
}
export async function updateFavorites(session: Session, ids: string[]) {
  await rpc('save_private_user_settings', { ...params(session), p_selected_masjid_ids: ids })
}
export async function updatePrayer(
  account: Account,
  date: string,
  index: number,
  add: boolean,
  friday = false,
  adhan = '',
) {
  const item = ALL_PRAYERS[index]
  if (!item || !days(account.day, 7).includes(date)) throw Error('Invalid check-in')
  const jummah = index === 1 && (add ? friday : account.fridays.includes(date))
  const payload = {
    ...params(account.session),
    p_prayer_date: date,
    p_prayer: jummah ? 'jummah' : item.key,
  }
  if (add)
    await rpc('save_private_prayer_checkin_v2', {
      ...payload,
      p_prayer_label: jummah ? 'Jumu’ah' : item.displayName,
      p_adhan_time: adhan,
    })
  else await rpc('delete_private_prayer_checkin', payload)
  return jummah
}
