import { useState, useEffect } from 'react'
import { Platform, Pressable, Text, View } from 'react-native'
import { dallasDate, dallasMinutes } from '../../lib/dallas-date'
import { nextFriday, upcomingFridayService } from '../../lib/friday'
import { getHijriDate, ALL_PRAYERS, JUMMAH_META, formatCountdownText } from '../../lib/prayer-utils'
import { mapPoint } from '../../lib/discovery'
import { roster } from '../../scripts/health'
import {
  art,
  Button,
  dateLabel,
  forest,
  gold,
  Hero,
  Icon,
  muted,
  openURL,
  s,
  sage,
  Search,
  stamp,
} from './ui'
import type { AdhanTimes } from '../../types'
import { compareRows, minutes, services, type Row } from './feed'
import type { FeedState } from './useFeed'
import { PlacesMap } from './Map'
import { Nearby } from './Places'
import { useSwipe } from './Motion'
import type { Book } from './Account'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { readyForNearbyOffer } from '../../lib/nearby'
import { discoveryRows } from '../../lib/discovery'
import { getNextPrayerIndex, getPrayersForDay } from '../../lib/prayer-utils'
import { MASJID_LABELS } from '../../lib/masjid-labels'

function directions(row: Row, friday: boolean) {
  const point = mapPoint(row.name)
  const target =
    (friday && row.friday_venue) || point?.join(',') || row.name + ', ' + row.city + ', TX'
  openURL('https://maps.apple.com/?daddr=' + encodeURIComponent(target))
}
function Checkin({
  book,
  day,
  index,
  label,
  adhan,
  tasbih,
}: {
  book: Book
  day: string
  index: number
  label: string
  adhan: string
  tasbih: () => void
}) {
  const [undo, set] = useState(false)
  const bit = index === 5 ? 1 : index
  const done = !!(book.history[day] & (1 << bit))
  useEffect(() => {
    if (!undo) return
    const id = setTimeout(() => set(false), 3000)
    return () => clearTimeout(id)
  }, [undo])
  return (
    <View style={s.row}>
      <View style={s.flex}>
        {done ? (
          <View style={{ alignItems: 'center' }}>
            <Text style={s.label}>✓ {label} recorded</Text>
            {undo ? (
              <Pressable
                accessibilityRole="button"
                disabled={book.blocked}
                onPress={() => {
                  set(false)
                  void book.check(day, bit)
                }}
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <Text style={[s.label, { textDecorationLine: 'underline' }]}>Undo</Text>
              </Pressable>
            ) : (
              <Text style={s.note}>May Allah accept it.</Text>
            )}
          </View>
        ) : (
          <Button
            disabled={book.blocked}
            label="I prayed at the masjid"
            strong
            onPress={async () => {
              if (await book.check(day, bit, index === 5, adhan)) set(true)
            }}
          />
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={tasbih}
        style={({ pressed }) => [
          s.button,
          { backgroundColor: '#D9B962', transform: [{ scale: pressed ? 0.96 : 1 }] },
        ]}
      >
        <Text style={s.label}>Tasbih</Text>
      </Pressable>
    </View>
  )
}

export type Saved = { blocked: boolean; ids: string[]; save: (ids: string[]) => Promise<boolean> }
export type Page = 'Qibla' | 'Masjids' | 'Schedule'
export function Home({
  feed,
  book,
  guideDone,
  tasbih,
  ids,
  show,
  choose,
}: {
  book: Book
  guideDone: boolean
  tasbih: () => void
  feed: FeedState
  ids: string[]
  show: (p: Page) => void
  choose: (row: Row) => void
}) {
  const { snapshot, now, busy, refresh } = feed
  const [selected, setSelected] = useState<number | null>(null)
  const [only, setOnly] = useState(true)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState(false)
  const [map, setMap] = useState(false)
  const [nearby, offer] = useState(false)
  const [extra, showExtra] = useState(false)
  const [nearbySelection, setNearbySelection] = useState('')
  const today = dallasDate(now)
  const friday = today === nextFriday(today)
  const data = snapshot?.data
  const all = data?.schedules ?? []
  const offerKey = 'iqama.nearby.v1.' + (book.session?.userId ?? 'guest')
  const canOffer =
    guideDone &&
    book.ready &&
    !book.blocked &&
    !ids.length &&
    !!data &&
    readyForNearbyOffer(all, today)
  useEffect(() => {
    offer(false)
    setNearbySelection('')
  }, [offerKey])
  useEffect(() => {
    if (!canOffer) return
    let live = true
    void AsyncStorage.getItem(offerKey)
      .then((value) => {
        if (live && !value) {
          offer(true)
          return AsyncStorage.setItem(offerKey, 'seen')
        }
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [offerKey, canOffer])
  const rows =
    only && ids.length && all.some((r) => !r.friday_only && ids.includes(r.id))
      ? all.filter((r) => ids.includes(r.id))
      : all
  const minute = dallasMinutes(now)
  const service = upcomingFridayService(rows, now)
  const rail = getPrayersForDay(friday)
  const auto = getNextPrayerIndex(
    {
      fajr: null,
      dhuhr: null,
      asr: null,
      maghrib: null,
      isha: null,
      ...data?.adhan,
      jummah: service,
    },
    friday,
    now,
  )
  const next = friday && auto === 1 ? 5 : auto
  const index = selected ?? next
  function select(i: number) {
    setSelected(i === next ? null : i)
    setMap(false)
    setQuery('')
    setSearch(false)
  }
  const swipe = useSwipe((step) => {
    const onRail = index === 5 ? 1 : index
    const i = (onRail + step + 5) % 5
    select(friday && i === 1 ? 5 : i)
  })
  const prayers = [...ALL_PRAYERS, JUMMAH_META]
  const p = prayers[index],
    jummah = p.key === 'jummah'
  const time = jummah ? upcomingFridayService(rows, now) : data?.adhan?.[p.key as keyof AdhanTimes]
  const remaining = (minutes(time) - minute) * 60 - now.getSeconds()
  const title = jummah ? 'Friday services' : p.displayName + ' iqama'
  const label = new Date(nextFriday(today) + 'T12:00:00Z').toLocaleDateString('en-US', {
    timeZone: 'America/Chicago',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const term = query.trim().toLowerCase()
  const include = (row: Row) =>
    [row.name, row.city, MASJID_LABELS[row.name]?.full, MASJID_LABELS[row.name]?.short]
      .join(' ')
      .toLowerCase()
      .includes(term)
  const matches = compareRows(search || map ? all : rows, p.key, now).filter(
    ({ row }) => !row.friday_only && include(row),
  )
  const fridayOnly = jummah
    ? compareRows(all, p.key, now).filter(({ row }) => row.friday_only && include(row))
    : []
  const chosen = jummah ? matches.concat(extra || !!term ? fridayOnly : []) : matches
  const places = map ? discoveryRows(all, p.key, now).filter(({ row }) => include(row)) : []
  const firstFriday = friday
    ? rows.flatMap((row) => services(row, 'jummah', now)).sort((a, b) => minutes(a) - minutes(b))[0]
    : null
  const checkTime = jummah ? firstFriday : time
  return (
    <>
      <View style={s.spread}>
        <Text style={[s.title, { flexShrink: 1 }]}>IqamaTime</Text>
        <Button icon="list" label="DFW Masjids" onPress={() => show('Masjids')} />
      </View>
      <Text style={[s.note, { marginTop: -9 }]}>
        {dateLabel(now)} · {stamp(now)} CT
      </Text>
      {snapshot ? (
        <>
          <Hero source={art[p.key]}>
            <Text style={[s.over, { color: '#F5DDAA' }]}>
              {jummah
                ? service
                  ? 'Next listed service'
                  : 'Jumu’ah'
                : index === next && remaining > 0
                  ? 'Next adhan'
                  : 'Today’s adhan'}
            </Text>
            <Text style={[s.name, s.white, { fontSize: 20, lineHeight: 27 }]}>
              {jummah ? 'Friday services' : p.displayName}
            </Text>
            <Text style={[s.title, s.white, { fontSize: time ? 39 : 25 }]}>
              {time ?? (jummah ? label : 'See iqamas')}
            </Text>
            <Text style={[s.text, s.white, { fontSize: 14 }]}>
              {!time
                ? jummah
                  ? 'No upcoming service listed'
                  : 'Adhan time unavailable'
                : remaining < -59
                  ? jummah
                    ? 'Service has started'
                    : 'Adhan has passed'
                  : formatCountdownText(remaining)}
            </Text>
          </Hero>
          <Text style={[s.note, s.center, { fontSize: 12 }]}>{getHijriDate()}</Text>
          <View style={[s.row, { gap: 3 }]}>
            {rail.map((prayer, pos) => {
              const i = friday && pos === 1 ? 5 : pos
              const at = i === 5 ? service : data?.adhan?.[prayer.key as keyof AdhanTimes]
              return (
                <Pressable
                  accessibilityRole="button"
                  key={prayer.key}
                  accessibilityLabel={prayer.displayName + ' adhan ' + (at ?? 'unavailable')}
                  accessibilityState={{ selected: i === index }}
                  onPress={() => select(i)}
                  style={[
                    s.flex,
                    {
                      alignItems: 'center',
                      paddingVertical: 11,
                      borderRadius: 15,
                      gap: 5,
                      backgroundColor: i === index ? forest : sage,
                    },
                  ]}
                >
                  <Text
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    style={[s.note, { fontSize: 12 }, i === index && s.white]}
                  >
                    {prayer.displayName}
                  </Text>
                  <Text style={[s.label, i === index && s.white]}>
                    {at?.replace(/ [AP]M$/, '') ?? 'N/A'}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </>
      ) : (
        <View style={s.card}>
          <Text style={s.name}>
            {busy ? 'Loading today’s times…' : 'Today’s schedules are unavailable'}
          </Text>
          <Text style={s.note}>Times are shown only for the current Dallas date.</Text>
          <Button label="Refresh" disabled={busy} onPress={refresh} />
        </View>
      )}
      <View style={[s.spread, { flexWrap: 'wrap', gap: 6 }]}>
        <Button icon="compass" label="Qibla" onPress={() => show('Qibla')} />
        <Button label="Nearby" icon="map-pin" onPress={() => offer(!nearby)} />
        <Button
          label={friday ? 'Dhuhr' : 'Jumu’ah'}
          icon="calendar"
          strong={friday ? index === 1 : jummah}
          onPress={() => select(friday ? (index === 1 ? next : 1) : jummah ? next : 5)}
        />
        {selected !== null && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setSelected(null)}
            style={{ paddingVertical: 12 }}
          >
            <Text style={s.label}>Auto</Text>
          </Pressable>
        )}
      </View>
      {nearby && (
        <Nearby
          rows={all}
          dismiss={() => offer(false)}
          save={async (next) => {
            const ok = await book.save(next)
            if (ok) {
              offer(false)
              setOnly(true)
              setNearbySelection(next.join(','))
            }
            return ok
          }}
        />
      )}
      {nearbySelection &&
      nearbySelection === ids.join(',') &&
      only &&
      !search &&
      !map &&
      !nearby ? (
        <Text style={s.note}>Showing {ids.length} nearby masjids with current times.</Text>
      ) : null}
      {snapshot && (
        <>
          <View style={s.spread}>
            <Text style={[s.heading, s.flex]}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search masjids"
              style={[s.circle, { height: 44, width: 44 }]}
              onPress={() => {
                setQuery('')
                setSearch(!search)
              }}
            >
              <Icon color={forest} size={18} name={search ? 'x' : 'search'} />
            </Pressable>
            {Platform.OS === 'ios' && (
              <Button
                label={map ? 'List' : 'Map'}
                icon={map ? 'list' : 'map'}
                onPress={() => setMap(!map)}
              />
            )}
          </View>
          {jummah && (
            <Text style={s.note}>
              Friday, {label} · Confirm the khutbah and service time with the organizer.
            </Text>
          )}
          {(search || map) && (
            <Search value={query} onChange={setQuery} label="Search masjid or city" />
          )}
          <View style={[s.spread, { marginTop: search || jummah ? 0 : -14 }]}>
            <Text style={s.note}>{matches.length} masjids · Central time</Text>
            {!!ids.length && (
              <Button
                label={only ? 'Show all' : 'Favorites'}
                onPress={() => {
                  setOnly(!only)
                  setMap(false)
                  setSearch(false)
                  setQuery('')
                }}
              />
            )}
          </View>
          {!!checkTime && minutes(checkTime) <= minute && (
            <Checkin
              key={offerKey + p.key}
              book={book}
              day={today}
              index={index}
              label={p.displayName}
              adhan={checkTime}
              tasbih={tasbih}
            />
          )}
          {map && (
            <PlacesMap
              choose={choose}
              items={places.filter((p) => !!p.point).map(({ row, time }) => ({ row, time }))}
            />
          )}
          {jummah && !!fridayOnly.length && !term && (
            <Button
              label={
                (extra ? 'Hide' : 'More') + ' Friday prayers in DFW (' + fridayOnly.length + ')'
              }
              onPress={() => showExtra(!extra)}
            />
          )}
          {!chosen.length && <Text style={s.note}>No matches in this list.</Text>}
          <View style={s.panel} {...swipe}>
            {chosen.map(({ row, times }) => {
              const alias = MASJID_LABELS[row.name]
              const past = times.length > 0 && times.every((t) => t.past)
              const source = row.prayer_times?.source_url || row.website_url
              return (
                <View key={row.id} style={[s.item, { paddingHorizontal: 12, gap: 2 }]}>
                  <View style={[s.row, { gap: 6 }]}>
                    <View style={s.flex}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={'Schedule for ' + row.name}
                        onPress={() => choose(row)}
                        style={{ minHeight: 40, justifyContent: 'center' }}
                      >
                        <Text style={[s.label, past && s.dim, { lineHeight: 20 }]}>
                          {alias?.full ?? row.name}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="link"
                        accessibilityLabel={'Source for ' + row.name}
                        onPress={() => openURL(source)}
                        hitSlop={{ bottom: 6 }}
                        style={{ minHeight: 30 }}
                      >
                        <Text style={[s.note, { fontSize: 12 }]}>
                          {alias ? alias.short + ' · ' : ''}
                          {row.city} ·{' '}
                          <Text style={{ textDecorationLine: 'underline' }}>Source ↗</Text>
                        </Text>
                      </Pressable>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={'Times for ' + row.name}
                      onPress={() => choose(row)}
                      style={{
                        alignItems: 'flex-end',
                        justifyContent: 'center',
                        minHeight: 46,
                        gap: 4,
                      }}
                    >
                      {times.length ? (
                        times.map((t, i) => (
                          <View key={i} style={{ alignItems: 'flex-end' }}>
                            <Text style={[s.price, t.past && s.dim]}>{t.value}</Text>
                            {t.past && (
                              <Text style={[s.note, { fontSize: 10, lineHeight: 12 }]}>Past</Text>
                            )}
                          </View>
                        ))
                      ) : (
                        <Text style={s.note}>Not listed</Text>
                      )}
                    </Pressable>
                    <Pressable
                      accessibilityLabel={'Directions to ' + row.name}
                      accessibilityRole="link"
                      style={s.circle}
                      onPress={() => directions(row, jummah)}
                    >
                      <Icon name="navigation" color={forest} size={17} />
                    </Pressable>
                  </View>
                  {jummah && (
                    <Text style={[s.note, { color: gold }]}>
                      {[
                        row.friday_only ? 'Friday only' : null,
                        row.friday_kind ?? 'Service',
                        row.friday_venue,
                        row.friday_note,
                        row.prayer_times?.friday_date && row.prayer_times.friday_date !== today
                          ? 'From ' + row.prayer_times.friday_date
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  )}
                </View>
              )
            })}
          </View>
        </>
      )}
    </>
  )
}

export function Schedule({ row, now, ids, save, blocked }: Saved & { row: Row; now: Date }) {
  const place = roster.find((r) => r.name === row.name)
  const fav = ids.includes(row.id)
  const friday = services(row, 'jummah', now)
  return (
    <>
      <Text style={s.heading}>{row.name}</Text>
      <Text style={s.text}>{place?.street || row.city}</Text>
      {!row.friday_only && (
        <View style={s.panel}>
          {ALL_PRAYERS.map((p) => {
            const value = services(row, p.key, now)[0]
            return (
              <View style={[s.item, s.spread]} key={p.key}>
                <Text style={s.name}>{p.displayName}</Text>
                <Text style={[s.price, minutes(value) < dallasMinutes(now) && s.dim]}>
                  {value ?? 'Verify'}
                </Text>
              </View>
            )
          })}
        </View>
      )}
      <View style={s.card}>
        <Text style={s.name}>Jumu’ah · {nextFriday(dallasDate(now))}</Text>
        <Text style={s.text}>
          {friday.length
            ? (row.friday_kind || 'Service') + ' · ' + friday.join(' / ')
            : 'Confirm the service with this masjid.'}
        </Text>
        {!!row.friday_venue && <Text style={s.text}>{row.friday_venue}</Text>}
        {!!row.friday_note && <Text style={s.note}>{row.friday_note}</Text>}
      </View>
      {!!row.prayer_times && (
        <Text style={s.note}>
          Schedule checked at {stamp(new Date(row.prayer_times.scraped_at))} CT
        </Text>
      )}
      <Button
        disabled={blocked}
        label={fav ? 'Remove from favorites' : 'Save to favorites'}
        icon="star"
        strong
        onPress={() => save(fav ? ids.filter((id) => id !== row.id) : [...ids, row.id])}
      />
      <Button
        label="Directions in Maps"
        icon="navigation"
        onPress={() => directions(row, !!row.friday_only)}
      />
      {!!row.friday_venue && !row.friday_only && (
        <Button
          label="Directions to Friday venue"
          icon="navigation"
          onPress={() => directions(row, true)}
        />
      )}
      {!!row.prayer_times?.source_url && row.prayer_times.source_url !== row.website_url && (
        <Button
          label="Prayer schedule source"
          icon="external-link"
          onPress={() => openURL(row.prayer_times!.source_url!)}
        />
      )}
      <Button
        label="Check official source"
        icon="external-link"
        onPress={() => openURL(row.website_url)}
      />
    </>
  )
}

export function Masjids({ rows, ids, save, blocked }: Saved & { rows: Row[] }) {
  const [q, setQ] = useState('')
  return (
    <>
      <Nearby rows={rows} save={save} />
      <View style={s.spread}>
        <Text style={s.heading}>{ids.length} favorites</Text>
        {!!ids.length && <Button disabled={blocked} label="Clear" onPress={() => save([])} />}
      </View>
      <Text style={s.note}>
        Select the masjids to show on Home. Keep this list empty to see all.
      </Text>
      <Search value={q} onChange={setQ} label="Search by city or name" />
      {!rows.some((r) =>
        (r.name + ' ' + r.city).toLowerCase().includes(q.toLowerCase().trim()),
      ) && <Text style={s.note}>No matches. Try another name.</Text>}
      <View style={s.panel}>
        {rows
          .filter((r) => (r.name + ' ' + r.city).toLowerCase().includes(q.toLowerCase().trim()))
          .map((r) => {
            const selected = ids.includes(r.id)
            return (
              <Pressable
                key={r.id}
                disabled={blocked}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                style={[s.item, s.spread]}
                onPress={() => save(selected ? ids.filter((x) => x !== r.id) : [...ids, r.id])}
              >
                <View style={s.flex}>
                  <Text style={s.name}>{r.name}</Text>
                  <Text style={s.note}>
                    {r.city}
                    {r.friday_only ? ' · Friday only' : ''}
                  </Text>
                </View>
                <Icon
                  name={selected ? 'check-circle' : 'circle'}
                  size={22}
                  color={selected ? forest : muted}
                />
              </Pressable>
            )
          })}
      </View>
    </>
  )
}
