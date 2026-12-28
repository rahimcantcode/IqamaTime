import { memo, useState, useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import {
  FlatList,
  RefreshControl,
  Platform,
  Pressable,
  Text,
  View,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
} from 'react-native'
import { dallasDate, dallasMinutes } from '../../lib/dallas-date'
import { nextFriday, upcomingFridayService } from '../../lib/friday'
import { getHijriDate, ALL_PRAYERS, JUMMAH_META, formatCountdownText } from '../../lib/prayer-utils'
import { Sheet } from './Panels'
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
import { PrayerPager } from './PrayerPager'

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
  const reduced = useReducedMotion()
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
          { backgroundColor: '#D9B962', transform: [{ scale: pressed && !reduced ? 0.98 : 1 }] },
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
  notice,
  scrollHome,
  visible,
}: {
  notice: ReactNode
  scrollHome: RefObject<(() => void) | null>
  visible: boolean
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
  const canOffer = useMemo(
    () =>
      guideDone &&
      book.ready &&
      !book.blocked &&
      !ids.length &&
      !!data &&
      readyForNearbyOffer(all, today),
    [guideDone, book.ready, book.blocked, ids.length, data, all, today],
  )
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
  const rows = useMemo(
    () =>
      only && ids.length && all.some((r) => !r.friday_only && ids.includes(r.id))
        ? all.filter((r) => ids.includes(r.id))
        : all,
    [only, ids, all],
  )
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
  const prayers = [...ALL_PRAYERS, JUMMAH_META]
  const hijri = useMemo(() => getHijriDate(), [today])
  const date = useMemo(() => dateLabel(now) + ' · ' + stamp(now), [now])
  const minuteStamp = Math.floor(+now / 60000)
  const schedules = useMemo(() => {
    const at = new Date(minuteStamp * 60000)
    const daily = rows.filter((r) => !r.friday_only)
    return prayers.map((p) =>
      p.key === 'jummah' && !friday
        ? []
        : compareRows(daily, p.key, at).sort(
            (a, b) => minutes(a.times[0]?.value) - minutes(b.times[0]?.value),
          ),
    )
  }, [rows, minuteStamp, friday])
  const firstFriday = useMemo(
    () =>
      friday
        ? rows
            .flatMap((row) => services(row, 'jummah', new Date(minuteStamp * 60000)))
            .sort((a, b) => minutes(a) - minutes(b))[0]
        : null,
    [rows, friday, minuteStamp],
  )
  const label = new Date(nextFriday(today) + 'T12:00:00Z').toLocaleDateString('en-US', {
    timeZone: 'America/Chicago',
    month: 'short',
    day: 'numeric',
  })
  const [panel, present] = useState<'select' | 'map' | null>(null)
  const [expanded, expand] = useState(false)
  const { width } = useWindowDimensions()
  const compact = width < 375
  const close = () => present(null)

  function page(index: number, active: boolean) {
    const p = prayers[index],
      jummah = p.key === 'jummah'
    const time = jummah ? service : data?.adhan?.[p.key as keyof AdhanTimes]
    const remaining = (minutes(time) - minute) * 60 - now.getSeconds()
    const title = jummah ? 'Friday services' : p.displayName + ' iqama'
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
    const checkTime = jummah ? firstFriday : time
    const header = (
      <>
        {active && notice}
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
        <Text style={h.date}>{date}</Text>
        {snapshot ? (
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
          {hijri}
        </Text>
        <Qibla />
        {snapshot && (
          <>
            <View style={h.rail}>
              {rail.map((prayer, pos) => {
                const i = friday && pos === 1 ? 5 : pos
                const at = i === 5 ? service : data?.adhan?.[prayer.key as keyof AdhanTimes]
                const active = i === index
                return (
                  <Pressable
                    key={prayer.key}
                    accessibilityRole="button"
                    accessibilityLabel={
                      prayer.displayName +
                      (i === 5 ? ' service ' : ' adhan ') +
                      (at ?? 'unavailable')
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
        {active && nearby && (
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
          {(!active || !nearby) && (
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
              accessibilityState={{ expanded: active && expanded }}
              style={[
                h.quick,
                active &&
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
              <Icon
                name={active && expanded ? 'chevron-up' : 'chevron-down'}
                size={13}
                color={forest}
              />
            </Pressable>
          )}
        </View>
        {!!nearbySelection && nearbySelection === ids.join(',') && only && !nearby && (
          <Text style={s.note}>Showing {ids.length} nearby masjids with current times.</Text>
        )}
        {snapshot && (
          <>
            {active && expanded && (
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
          </>
        )}
      </>
    )
    return (
      <HomeList
        header={header}
        active={active}
        visible={visible}
        scrollHome={scrollHome}
        matches={schedules[index]}
        jummah={jummah}
        choose={choose}
        busy={busy}
        onRefresh={() => {
          void refresh()
          void book.sync()
        }}
      />
    )
  }
  return (
    <>
      {snapshot ? (
        <PrayerPager index={index} friday={friday} select={select}>
          {page}
        </PrayerPager>
      ) : (
        page(index, true)
      )}
      {panel === 'select' && (
        <Sheet title="Select masjids" close={close}>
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
        </Sheet>
      )}
      {panel === 'map' && (
        <Discovery
          rows={all}
          prayer={prayers[index].key}
          title={index === 5 ? 'Friday services' : prayers[index].displayName + ' iqama'}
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

type Match = ReturnType<typeof compareRows>[number]
type HomeListProps = {
  active: boolean
  visible: boolean
  scrollHome: RefObject<(() => void) | null>
  header: ReactNode
  matches: Match[]
  jummah: boolean
  busy: boolean
  onRefresh: () => void
  choose: (row: Row) => void
}

function HomeList({
  active,
  visible,
  scrollHome,
  header,
  matches,
  jummah,
  busy,
  onRefresh,
  choose,
}: HomeListProps) {
  const { width } = useWindowDimensions()
  const list = useRef<FlatList<Match>>(null)
  const web = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    // Every incoming page, including a wraparound copy, starts at its banner.
    if (!active) {
      list.current?.scrollToOffset({ offset: 0, animated: false })
      return
    }
    scrollHome.current = () => {
      list.current?.scrollToOffset({ offset: 0, animated: !reduced })
      web.current?.scrollTo({ y: 0, animated: !reduced })
    }
    return () => {
      scrollHome.current = null
    }
  }, [active, scrollHome, reduced])
  const body = {
    paddingHorizontal: Math.min(24, Math.max(16, 0.05 * width)),
    paddingTop: 16,
    paddingBottom: 38,
  }
  const item = (match: Match) => (
    <MasjidRow key={match.row.id} match={match} jummah={jummah} choose={choose} />
  )
  if (Platform.OS === 'web') {
    return (
      <ScrollView
        ref={web}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.body, body, { maxWidth: 672, gap: 0 }]}
      >
        {header}
        {matches.map(item)}
      </ScrollView>
    )
  }
  return (
    <FlatList
      ref={list}
      directionalLockEnabled
      scrollsToTop={active && visible}
      contentInsetAdjustmentBehavior="never"
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={active && busy} onRefresh={onRefresh} tintColor={forest} />
      }
      contentContainerStyle={body}
      ListHeaderComponent={<View>{header}</View>}
      data={matches}
      keyExtractor={(match) => match.row.id}
      initialNumToRender={7}
      maxToRenderPerBatch={5}
      windowSize={3}
      renderItem={({ item: match }) => item(match)}
    />
  )
}

const MasjidRow = memo(function MasjidRow({
  match: { row, times },
  jummah,
  choose,
}: {
  match: Match
  jummah: boolean
  choose: (row: Row) => void
}) {
  const alias = MASJID_LABELS[row.name]
  const past = times.length > 0 && times.every((t) => t.past)
  const source = row.prayer_times?.source_url || row.website_url
  return (
    <View style={h.entry}>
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
            {[row.friday_kind, row.friday_venue, row.friday_note].filter(Boolean).join(' · ')}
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
              {t.past && <Text style={[h.past, { fontSize: 10.5, lineHeight: 12 }]}>Past</Text>}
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
})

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
    <Sheet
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
    </Sheet>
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
        {ids.length
          ? ids.length + (ids.length === 1 ? ' favorite' : ' favorites')
          : 'Showing all masjids. Tap one to save your first favorite.'}
      </Text>
      {onFilter && !!ids.length && (
        <Button label={filter ? 'Show all' : 'Favorites'} onPress={onFilter} />
      )}
      {auto && <Button label="Follow next prayer automatically" onPress={auto} />}
      <Search value={q} onChange={setQ} label="Search masjid or city" />
      {!matches.length && <Text style={s.note}>No matches. Try another name.</Text>}
      <View style={{ gap: 8 }}>
        {matches.map((r) => {
          const selected = ids.includes(r.id)
          return (
            <Pressable
              key={r.id}
              disabled={blocked}
              accessibilityRole="checkbox"
              accessibilityLabel={r.name + ', ' + r.city}
              accessibilityState={{ checked: selected }}
              aria-checked={Platform.OS === 'web' ? selected : undefined}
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
