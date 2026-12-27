import { useState } from 'react'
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

export type Saved = { ids: string[]; save: (ids: string[]) => void }
export type Page = 'Qibla' | 'Masjids' | 'Schedule'
export function Home({
  feed,
  ids,
  show,
  choose,
}: {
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
  const today = dallasDate(now)
  const friday = today === nextFriday(today)
  const data = snapshot?.data
  const all = data?.schedules ?? []
  const rows =
    only && ids.length && all.some((r) => ids.includes(r.id))
      ? all.filter((r) => ids.includes(r.id))
      : all
  const minute = dallasMinutes(now)
  const next = ALL_PRAYERS.findIndex(
    (p) =>
      minutes(data?.adhan?.[p.key as keyof AdhanTimes]) > minute &&
      !!data?.adhan?.[p.key as keyof AdhanTimes],
  )
  const available = ALL_PRAYERS.findIndex((p) =>
    rows.some(
      (row) =>
        !!row.prayer_times?.[p.key as keyof AdhanTimes] &&
        minutes(row.prayer_times[p.key as keyof AdhanTimes]) >= minute,
    ),
  )
  const index =
    selected ??
    (friday && upcomingFridayService(rows, now) && minute >= 660
      ? 5
      : available !== -1
        ? available
        : next === -1
          ? 4
          : next)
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
  const matches = compareRows(rows, p.key, now).filter(({ row }) =>
    (row.name + ' ' + row.city).toLowerCase().includes(query.toLowerCase().trim()),
  )
  return (
    <>
      <View style={s.spread}>
        <Text style={[s.title, { flexShrink: 1 }]}>IqamaTime</Text>
        <Button icon="sliders" label="Masjids" onPress={() => show('Masjids')} />
      </View>
      <Text style={[s.note, { marginTop: -9 }]}>{dateLabel(now)} · Dallas, TX</Text>
      {snapshot ? (
        <>
          <Hero source={art[p.key]}>
            <Text style={[s.over, { color: '#F5DDAA' }]}>
              {jummah ? 'Jumu’ah' : index === next ? 'Next adhan' : 'Today’s adhan'}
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
                  ? 'Confirm with each masjid'
                  : 'Adhan unavailable'
                : remaining < -59
                  ? 'Already started'
                  : formatCountdownText(remaining)}
            </Text>
          </Hero>
          <View style={[s.row, { gap: 3 }]}>
            {ALL_PRAYERS.map((prayer, i) => {
              const at = data?.adhan?.[prayer.key as keyof AdhanTimes]
              return (
                <Pressable
                  accessibilityRole="button"
                  key={prayer.key}
                  accessibilityLabel={prayer.displayName + ' adhan ' + (at ?? 'unavailable')}
                  accessibilityState={{ selected: i === index }}
                  onPress={() => setSelected(i)}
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
      <View style={s.spread}>
        <Button icon="compass" label="Qibla" onPress={() => show('Qibla')} />
        <Button
          label="Jumu’ah"
          icon="calendar"
          strong={jummah}
          onPress={() => setSelected(jummah ? null : 5)}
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
            {Platform.OS === 'ios' && !jummah && (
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
          {search && <Search value={query} onChange={setQuery} label="Search masjid or city" />}
          <View style={[s.spread, { marginTop: search || jummah ? 0 : -14 }]}>
            <Text style={s.note}>{matches.length} masjids · Central time</Text>
            {!!ids.length && (
              <Button label={only ? 'Show all' : 'Favorites'} onPress={() => setOnly(!only)} />
            )}
          </View>
          {map && !jummah && (
            <PlacesMap
              choose={choose}
              items={matches.map(({ row, times }) => ({ row, time: times[0]?.value ?? 'Check source' }))}
            />
          )}
          {!matches.length && <Text style={s.note}>No matches in this list.</Text>}
          <View style={s.panel}>
            {matches.map(({ row, times }) => (
              <Pressable
                key={row.id}
                accessibilityRole="button"
                onPress={() => choose(row)}
                style={({ pressed }) => [s.item, pressed && { backgroundColor: sage }]}
              >
                <View style={s.spread}>
                  <View style={[s.flex, { gap: 3 }]}>
                    <Text style={s.name}>{row.name}</Text>
                    <Text style={s.note}>
                      {row.city}
                      {jummah ? ' · ' + (row.friday_kind || 'Service') : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    {times.length ? (
                      times.map((t) => (
                        <View key={t.value} style={{ alignItems: 'flex-end' }}>
                          <Text style={[s.price, t.past && s.dim]}>{t.value}</Text>
                          {t.past && <Text style={[s.note, { fontSize: 11 }]}>Past</Text>}
                        </View>
                      ))
                    ) : (
                      <Text style={s.note}>Verify</Text>
                    )}
                  </View>
                  <Icon name="chevron-right" color={muted} size={15} />
                </View>
                {jummah && !!row.friday_venue && (
                  <Text style={[s.note, { color: gold }]}>{row.friday_venue}</Text>
                )}
              </Pressable>
            ))}
          </View>
          <Text style={[s.note, s.center]}>{getHijriDate()}</Text>
        </>
      )}
    </>
  )
}

export function Schedule({ row, now, ids, save }: Saved & { row: Row; now: Date }) {
  const place = roster.find((r) => r.name === row.name)
  const point = mapPoint(row.name)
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
        <Text style={s.note}>Schedule checked at {stamp(new Date(row.prayer_times.scraped_at))} CT</Text>
      )}
      <Button
        label={fav ? 'Remove from favorites' : 'Save to favorites'}
        icon="star"
        strong
        onPress={() => save(fav ? ids.filter((id) => id !== row.id) : [...ids, row.id])}
      />
      {point && !row.friday_venue && (
        <Button
          label="Directions in Maps"
          icon="navigation"
          onPress={() => openURL('https://maps.apple.com/?daddr=' + point.join(','))}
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

export function Masjids({ rows, ids, save }: Saved & { rows: Row[] }) {
  const [q, setQ] = useState('')
  return (
    <>
      <Nearby rows={rows} save={save} />
      <View style={s.spread}>
        <Text style={s.heading}>{ids.length} favorites</Text>
        {!!ids.length && <Button label="Clear" onPress={() => save([])} />}
      </View>
      <Text style={s.note}>Select the masjids to show on Home. Keep this list empty to see all.</Text>
      <Search value={q} onChange={setQ} label="Search by city or name" />
      <View style={s.panel}>
        {rows
          .filter((r) => (r.name + ' ' + r.city).toLowerCase().includes(q.toLowerCase().trim()))
          .map((r) => {
            const selected = ids.includes(r.id)
            return (
              <Pressable
                key={r.id}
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
