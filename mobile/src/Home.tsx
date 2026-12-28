import { useState, useEffect, type ReactNode } from 'react'
import {
  Animated,
  Platform,
  Pressable,
  Text,
  View,
  Modal,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  useWindowDimensions,
} from 'react-native'
import { dallasDate, dallasMinutes } from '../../lib/dallas-date'
import { nextFriday, upcomingFridayService } from '../../lib/friday'
import { getHijriDate, ALL_PRAYERS, JUMMAH_META, formatCountdownText } from '../../lib/prayer-utils'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Courtyard, h, ivory, mint, faded, rim } from './Courtyard'
import { roster } from '../../scripts/health'
import {
  MasjidPattern,
  Button,
  dateLabel,
  forest,
  gold,
  Icon,
  muted,
  openURL,
  s,
  Search,
  stamp,
} from './ui'
import type { AdhanTimes, PrayerKey } from '../../types'
import { compareRows, minutes, services, type Row } from './feed'
import type { FeedState } from './useFeed'
import { PlacesMap } from './Map'
import { Nearby, Qibla } from './Places'
import { usePrayerSwipe } from './usePrayerSwipe'
import { useReducedMotion } from './Motion'
import type { Book } from './Account'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { readyForNearbyOffer } from '../../lib/nearby'
import { discoveryRows, mapPoint } from '../../lib/discovery'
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
export type Page = 'Masjids' | 'Schedule'
export function Home({
  feed,
  book,
  guideDone,
  tasbih,
  ids,
  choose,
}: {
  book: Book
  guideDone: boolean
  tasbih: () => void
  feed: FeedState
  ids: string[]
  choose: (row: Row) => void
}) {
  const { snapshot, now, busy, refresh } = feed
  const [selected, setSelected] = useState<number | null>(null)
  const [only, setOnly] = useState(true)
  const [nearby, offer] = useState(false)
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
  }
  const { handlers, motion } = usePrayerSwipe(index, friday, select)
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
  })
  const clockLabel = jummah ? 'Listed service' : 'Today’s adhan'
  const clockNote = !time
    ? jummah
      ? 'No upcoming service listed'
      : 'Adhan time unavailable'
    : remaining < -59
      ? jummah
        ? 'Service has started'
        : 'Adhan has passed'
      : formatCountdownText(remaining)
  const matches = compareRows(rows, p.key, now)
    .filter(({ row }) => !row.friday_only)
    .sort((a, b) => minutes(a.times[0]?.value) - minutes(b.times[0]?.value))
  const firstFriday = friday
    ? rows.flatMap((row) => services(row, 'jummah', now)).sort((a, b) => minutes(a) - minutes(b))[0]
    : null
  const checkTime = jummah ? firstFriday : time
  const [panel, present] = useState<'select' | 'map' | null>(null)
  const [expanded, expand] = useState(false)
  const { width } = useWindowDimensions()
  const compact = width < 375
  const close = () => present(null)
  return (
    <>
      <View style={[s.spread, { gap: 8 }]}>
        <View style={[s.row, { gap: 8, flexShrink: 1 }]}>
          <View style={h.arch} />
          <Text
            accessibilityRole="header"
            adjustsFontSizeToFit
            numberOfLines={1}
            style={[h.brand, { fontSize: width <= 350 ? 24 : 28 }]}
          >
            IqamaTime
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="DFW Masjids"
          onPress={() => present('select')}
          style={({ pressed }) => [
            h.action,
            {
              borderRadius: 30,
              backgroundColor: pressed ? '#cedfd4' : mint,
              borderColor: '#153f3526',
              gap: 6,
              paddingHorizontal: compact ? 8 : 13,
            },
          ]}
        >
          {!compact && <Icon name="list" size={16} color={forest} />}
          <Text style={h.actionText}>DFW Masjids</Text>
          <Icon name="chevron-down" size={14} color={forest} />
        </Pressable>
      </View>
      <Text style={h.date}>
        {dateLabel(now)} · {stamp(now)}
      </Text>
      {snapshot ? (
        <View {...handlers} style={{ overflow: 'hidden' }}>
          <Animated.View style={motion}>
            <Courtyard
              prayer={p.key}
              name={p.displayName}
              time={time}
              label={
                index === next && remaining > 0
                  ? jummah
                    ? 'Next listed service'
                    : 'Next adhan'
                  : clockLabel
              }
              remaining={clockNote}
            />
          </Animated.View>
        </View>
      ) : (
        <View style={s.card}>
          <Text style={s.name}>
            {busy ? 'Loading today’s times…' : 'Today’s schedules are unavailable'}
          </Text>
          <Text style={s.note}>Times are shown only for the current Dallas date.</Text>
          <Button label="Refresh" disabled={busy} onPress={refresh} />
        </View>
      )}
      <Text testID="hijri-date" style={h.hijri}>
        {getHijriDate()}
      </Text>
      <Qibla />
      {snapshot && (
        <>
          <View {...handlers} style={h.rail}>
            {rail.map((prayer, pos) => {
              const i = friday && pos === 1 ? 5 : pos
              const at = i === 5 ? service : data?.adhan?.[prayer.key as keyof AdhanTimes]
              const active = i === index
              return (
                <Pressable
                  key={prayer.key}
                  accessibilityRole="button"
                  accessibilityLabel={
                    prayer.displayName + (i === 5 ? ' service ' : ' adhan ') + (at ?? 'unavailable')
                  }
                  accessibilityState={{ selected: active }}
                  aria-pressed={Platform.OS === 'web' ? active : undefined}
                  onPress={() => select(i)}
                  style={({ pressed }) => [
                    h.prayer,
                    active && { borderColor: '#C9A951' },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <MasjidPattern />
                  {active && (
                    <View
                      pointerEvents="none"
                      style={[
                        StyleSheet.absoluteFill,
                        { borderRadius: 13, borderWidth: 1.5, borderColor: '#C9A951' },
                      ]}
                    />
                  )}
                  <Text
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    style={[
                      h.actionText,
                      {
                        fontSize: Math.min(13, Math.max(10.4, width * 0.0298)),
                        lineHeight: Math.min(20, Math.max(16, width * 0.045)),
                      },
                      { color: active ? '#F4D495' : '#fff' },
                    ]}
                  >
                    {prayer.displayName}
                  </Text>
                  <Text adjustsFontSizeToFit numberOfLines={1} style={h.time}>
                    {at?.replace(/\s*[AP]M$/i, '') ?? 'N/A'}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </>
      )}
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
      <View style={[s.spread, { flexWrap: 'wrap', rowGap: 0 }]}>
        {!nearby && (
          <Pressable accessibilityRole="button" style={h.quick} onPress={() => offer(true)}>
            <Icon name="map-pin" size={16} color="#38593f" />
            <Text
              style={{
                fontFamily: 'InterRegular',
                fontSize: width < 375 ? 14 : 16,
                color: '#38593f',
              }}
            >
              Nearby masjids
            </Text>
          </Pressable>
        )}
        {snapshot && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            style={[
              h.quick,
              expanded && {
                width: '100%',
                backgroundColor: ivory,
                paddingHorizontal: 13,
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
              },
            ]}
            onPress={() => expand(!expanded)}
          >
            <Text style={[h.actionText, { color: '#22352a' }]}>Jumu’ah · {label}</Text>
            <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={13} color={forest} />
          </Pressable>
        )}
      </View>
      {!!nearbySelection && nearbySelection === ids.join(',') && only && !nearby && (
        <Text style={s.note}>Showing {ids.length} nearby masjids with current times.</Text>
      )}
      {snapshot && (
        <>
          {expanded && (
            <FridayList
              rows={rows}
              all={all}
              now={now}
              friday={friday}
              selectDhuhr={() => {
                select(1)
                expand(false)
              }}
            />
          )}
          <View {...handlers} style={{ overflow: 'hidden' }}>
            <Animated.View style={motion}>
              <View style={[s.spread, { paddingVertical: 8 }]}>
                <Text accessibilityRole="header" style={h.heading}>
                  {title}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Map"
                  onPress={() => present('map')}
                  style={({ pressed }) => [h.action, pressed && { backgroundColor: mint }]}
                >
                  <Icon name="map" size={17} color={forest} />
                  <Text style={h.actionText}>Map</Text>
                </Pressable>
              </View>
              {!!checkTime && minutes(checkTime) <= minute && (
                <View style={{ marginTop: 6, marginBottom: 11 }}>
                  <Checkin
                    key={offerKey + p.key}
                    book={book}
                    day={today}
                    index={index}
                    label={p.displayName}
                    adhan={checkTime}
                    tasbih={tasbih}
                  />
                </View>
              )}
              <View>
                {matches.map(({ row, times }) => {
                  const alias = MASJID_LABELS[row.name]
                  const past = times.length > 0 && times.every((t) => t.past)
                  const source = row.prayer_times?.source_url || row.website_url
                  return (
                    <View key={row.id} style={h.entry}>
                      <View style={[s.flex, { minHeight: 44, justifyContent: 'center', gap: 3 }]}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={'Schedule for ' + row.name}
                          hitSlop={{ top: 10 }}
                          onPress={() => choose(row)}
                        >
                          <Text style={[h.name, past && h.past]}>{alias?.full ?? row.name}</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="link"
                          accessibilityLabel={'Source for ' + row.name}
                          onPress={() => openURL(source)}
                          hitSlop={{ bottom: 10 }}
                        >
                          <Text style={[h.source, past && h.past]}>
                            {alias ? alias.short + ' · ' : ''}
                            {row.city} · Source{' '}
                            <Icon name="arrow-up-right" size={12} color={past ? faded : '#59645e'} />
                          </Text>
                        </Pressable>
                        {jummah && (
                          <Text style={[h.source, past && h.past]}>
                            {[row.friday_kind, row.friday_venue, row.friday_note]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        )}
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={'Times for ' + row.name}
                        onPress={() => choose(row)}
                        style={{
                          alignItems: 'flex-end',
                          justifyContent: 'center',
                          minHeight: 44,
                          gap: 4,
                        }}
                      >
                        {times.length ? (
                          times.map((t, i) => (
                            <View key={i} style={{ alignItems: 'flex-end' }}>
                              <Text style={[h.price, t.past && h.past]}>{t.value}</Text>
                              {t.past && (
                                <Text style={[h.past, { fontSize: 10.5, lineHeight: 12 }]}>Past</Text>
                              )}
                            </View>
                          ))
                        ) : (
                          <Text style={h.source}>Not listed</Text>
                        )}
                      </Pressable>
                      <Pressable
                        accessibilityRole="link"
                        accessibilityLabel={'Directions to ' + row.name}
                        onPress={() => directions(row, jummah)}
                        style={[h.directions, past && { backgroundColor: '#ebece6' }]}
                      >
                        <Icon name="navigation" size={17} color={past ? faded : forest} />
                      </Pressable>
                    </View>
                  )
                })}
              </View>
            </Animated.View>
          </View>
        </>
      )}
      {panel === 'select' && (
        <HomeSheet title="Select masjids" close={close}>
          <Masjids
            rows={all}
            ids={ids}
            blocked={book.blocked}
            save={async (ids) => {
              const ok = await book.save(ids)
              if (ok) setOnly(true)
              return ok
            }}
            filter={only}
            onFilter={() => setOnly(!only)}
            auto={selected === null ? undefined : () => setSelected(null)}
          />
          {!!book.error && <Text style={[s.warn, s.note]}>{book.error}</Text>}
        </HomeSheet>
      )}
      {panel === 'map' && (
        <Discovery
          rows={all}
          prayer={p.key}
          title={title}
          now={now}
          close={close}
          choose={(row) => {
            close()
            choose(row)
          }}
        />
      )}
    </>
  )
}

function FridayList({
  rows,
  all,
  now,
  friday,
  selectDhuhr,
}: {
  rows: Row[]
  all: Row[]
  now: Date
  friday: boolean
  selectDhuhr: () => void
}) {
  const [extra, showExtra] = useState(false)
  const other = all.filter((r) => r.friday_only)
  const entry = (row: Row) => {
    const times = services(row, 'jummah', now)
    const from = row.prayer_times?.friday_date
    return (
      <View style={h.entry} key={row.id}>
        <Pressable style={s.flex} accessibilityRole="link" onPress={() => openURL(row.website_url)}>
          <Text style={[s.label, { textDecorationLine: 'underline' }]}>{row.name}</Text>
          <Text style={s.note}>
            {[row.city, row.friday_venue, row.friday_note].filter(Boolean).join(' · ')}
          </Text>
        </Pressable>
        <View style={{ alignItems: 'flex-end', maxWidth: '45%' }}>
          {!!times.length && <Text style={s.note}>{row.friday_kind ?? 'Service'}</Text>}
          <Text style={[s.label, { textAlign: 'right' }]}>
            {times.length ? times.join('\n') : 'Check website'}
          </Text>
          {from && from !== dallasDate(now) && (
            <Text style={[s.note, { color: gold }]}>From {from}</Text>
          )}
        </View>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={'Friday directions to ' + row.name}
          onPress={() => directions(row, true)}
          style={h.directions}
        >
          <Icon name="navigation" size={17} color={forest} />
        </Pressable>
      </View>
    )
  }
  return (
    <View
      style={{
        backgroundColor: ivory,
        padding: 13,
        borderBottomLeftRadius: 16,
        borderBottomRightRadius: 16,
      }}
    >
      <Text style={s.note}>
        Confirm khutbah and prayer start times with the masjid before leaving.
      </Text>
      {friday && <Button label="Dhuhr" onPress={selectDhuhr} />}
      {rows.filter((row) => !row.friday_only).map(entry)}
      {other.length > 0 && (
        <Button
          label={(extra ? 'Hide' : 'More') + ' Friday prayers in DFW (' + other.length + ')'}
          onPress={() => showExtra(!extra)}
        />
      )}
      {extra && other.map(entry)}
    </View>
  )
}
function HomeSheet({
  title,
  close,
  children,
  action,
}: {
  title: string
  close: () => void
  children: ReactNode
  action?: ReactNode
}) {
  const reduced = useReducedMotion()
  const insets = useSafeAreaInsets()
  return (
    <Modal visible transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={close}>
      <KeyboardAvoidingView
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          alignItems: 'center',
          backgroundColor: 'rgba(0,0,0,.28)',
        }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={close} />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={close}
          style={{
            maxHeight: '88%',
            width: '100%',
            maxWidth: 672,
            backgroundColor: ivory,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            paddingTop: 12,
          }}
        >
          <View
            style={{
              height: 4,
              width: 40,
              borderRadius: 3,
              backgroundColor: rim,
              alignSelf: 'center',
            }}
          />
          <View style={[s.spread, { paddingHorizontal: 20, paddingVertical: 10 }]}>
            <Text accessibilityRole="header" style={[h.heading, s.flex]}>
              {title}
            </Text>
            {action}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Close ' + title}
              onPress={close}
              style={h.directions}
            >
              <Icon name="x" size={19} color={forest} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingBottom: Math.max(insets.bottom, 24),
              gap: 12,
            }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

function matchesTerm(row: Row, q: string) {
  return [row.name, row.city, MASJID_LABELS[row.name]?.full, MASJID_LABELS[row.name]?.short]
    .join(' ')
    .toLowerCase()
    .includes(q.trim().toLowerCase())
}

function Discovery({
  rows,
  prayer,
  title,
  now,
  close,
  choose,
}: {
  rows: Row[]
  prayer: PrayerKey
  title: string
  now: Date
  close: () => void
  choose: (row: Row) => void
}) {
  const [query, setQuery] = useState('')
  const [list, toggle] = useState(Platform.OS !== 'ios')
  const results = discoveryRows(rows, prayer, now).filter(({ row }) => matchesTerm(row, query))
  const mapped = results.filter((p) => !!p.point)
  const asList = list || !mapped.length
  return (
    <HomeSheet
      title="Discover"
      close={close}
      action={
        Platform.OS === 'ios' && mapped.length > 0 ? (
          <Button
            label={list ? 'Map' : 'List'}
            icon={list ? 'map' : 'list'}
            onPress={() => toggle(!list)}
          />
        ) : null
      }
    >
      <Search label="Search masjid or city" value={query} onChange={setQuery} />
      <Text style={s.note}>
        {title} · {asList ? results.length : mapped.length} masjids{asList ? '' : ' on map'}
      </Text>
      {!asList ? (
        <PlacesMap items={mapped} choose={choose} />
      ) : results.length ? (
        results.map(({ row, time }) => (
          <Pressable
            key={row.id}
            accessibilityRole="button"
            accessibilityLabel={'Explore ' + row.name}
            onPress={() => choose(row)}
            style={h.entry}
          >
            <View style={s.flex}>
              <Text style={h.name}>{row.name}</Text>
              <Text style={h.source}>{row.city}</Text>
            </View>
            <Text style={[h.price, time === 'Past' && h.past]}>{time}</Text>
            <Icon name="chevron-right" size={15} color={forest} />
          </Pressable>
        ))
      ) : (
        <Text style={s.note}>No matches. Try another city.</Text>
      )}
    </HomeSheet>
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

export function Masjids({
  rows,
  ids,
  save,
  blocked,
  filter,
  onFilter,
  auto,
}: Saved & { rows: Row[]; filter?: boolean; onFilter?: () => void; auto?: () => void }) {
  const [q, setQ] = useState('')
  const matches = rows.filter((r) => matchesTerm(r, q))
  return (
    <>
      <View style={s.spread}>
        <Text style={[s.over, s.flex]}>Favorite masjids</Text>
        {!!ids.length && <Button disabled={blocked} label="Clear" onPress={() => save([])} />}
      </View>
      <Text style={s.note}>
        {ids.length ? ids.length + ' favorites' : 'Showing all masjids. Tap to filter.'}
      </Text>
      {onFilter && !!ids.length && (
        <Button label={filter ? 'Show all' : 'Favorites'} onPress={onFilter} />
      )}
      {auto && <Button label="Follow next prayer automatically" onPress={auto} />}
      <Search value={q} onChange={setQ} label="Search masjid or city" />
      {!matches.length && <Text style={s.note}>No matches. Try another name.</Text>}
      <View style={{ gap: 8 }}>
        {matches.map((r) => {
          const selected = !ids.length || ids.includes(r.id)
          return (
            <Pressable
              key={r.id}
              disabled={blocked}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              style={[
                s.spread,
                {
                  backgroundColor: '#F4F1EA',
                  borderWidth: 1,
                  borderColor: rim,
                  borderRadius: 19,
                  padding: 16,
                  minHeight: 70,
                },
              ]}
              onPress={() => save(selected ? ids.filter((x) => x !== r.id) : [...ids, r.id])}
            >
              <View style={s.flex}>
                <Text style={h.actionText}>{r.name}</Text>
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
      <Nearby rows={rows} save={save} />
      <Text style={[s.note, s.center]}>IqamaTime · Refreshed daily after midnight CT</Text>
    </>
  )
}
