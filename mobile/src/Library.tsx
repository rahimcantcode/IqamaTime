import { useMemo, useState } from 'react'
import { Pressable, Text, View, ScrollView, Modal, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Sheet } from './Panels'
import { DHIKR_HERO_CARD, DHIKR_SECTIONS } from '../../lib/dhikr-data'
import { epicRecurringEvents } from '../../data/epic-recurring-events'
import {
  dateHeading,
  prepareFeed,
  filterFeed,
  freshnessLabel,
  type FeedEvent,
} from '../../lib/updates/feed'
import { dallasDate } from '../../lib/dallas-date'
import { art, Button, forest, Hero, Icon, muted, openURL, s, sage, Search } from './ui'

const icons: Record<string, React.ComponentProps<typeof Icon>['name']> = {
  Sparkles: 'sun',
  Sun: 'sun',
  Moon: 'moon',
  Heart: 'heart',
  Star: 'star',
  Clock: 'clock',
  Navigation: 'navigation',
  LogIn: 'log-in',
  LogOut: 'log-out',
  Compass: 'compass',
  Shield: 'shield',
  Plane: 'send',
  Mic: 'mic',
  MessageCircle: 'message-circle',
  Sunset: 'sunset',
}
const cards = [DHIKR_HERO_CARD, ...DHIKR_SECTIONS.flatMap((section) => section.cards)]
export function Library({ open }: { open: (slug: string) => void }) {
  const [q, setQ] = useState('')
  const [search, setSearch] = useState(false)
  const list = cards.filter((c) =>
    q.trim()
      ? (c.title + ' ' + c.description).toLowerCase().includes(q.toLowerCase().trim())
      : !['morning', 'evening', 'post-salah'].includes(c.id),
  )
  return (
    <>
      <View style={s.spread}>
        <View style={s.flex}>
          <Text style={s.title}>Dhikr</Text>
          <Text style={s.note}>Remembrance for your day</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={search ? 'Close search' : 'Search dhikr and duas'}
          onPress={() => {
            setSearch(!search)
            setQ('')
          }}
          style={s.circle}
        >
          <Icon name={search ? 'x' : 'search'} size={20} color={forest} />
        </Pressable>
      </View>
      {search && <Search label="Search dhikr and duas" value={q} onChange={setQ} />}
      {!q.trim() && (
        <>
          <Pressable accessibilityRole="button" onPress={() => open('post-salah')}>
            <Hero source={art.garden}>
              <Text style={[s.over, { color: '#FFE1AC' }]}>After salah</Text>
              <Text
                style={[s.white, { fontSize: 32, lineHeight: 52, alignSelf: 'flex-start' }]}
                accessibilityLanguage="ar"
              >
                سُبْحَانَ اللَّهِ
              </Text>
              <Text style={[s.heading, s.white]}>Post-salah dhikr</Text>
              <Text style={[s.label, s.white]}>Begin dhikr →</Text>
            </Hero>
          </Pressable>
          <Text style={s.heading}>Daily remembrance</Text>
          <View style={s.row}>
            {(['morning', 'evening'] as const).map((id) => (
              <Pressable
                key={id}
                testID={'collection-' + id}
                accessibilityLabel={id === 'morning' ? 'Morning, after Fajr' : 'Evening, after Asr'}
                style={s.flex}
                accessibilityRole="button"
                onPress={() => open(id)}
              >
                <View style={s.panel}>
                  <Image source={art[id]} style={{ height: 90 }} />
                  <View style={[s.row, { paddingHorizontal: 12, paddingTop: 12, gap: 6 }]}>
                    <Icon name={id === 'morning' ? 'sun' : 'moon'} color={forest} size={17} />
                    <Text style={s.name}>{id === 'morning' ? 'Morning' : 'Evening'}</Text>
                  </View>
                  <Text style={[s.note, { paddingHorizontal: 12, paddingBottom: 12 }]}>
                    {id === 'morning' ? 'After Fajr' : 'After Asr'}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </>
      )}
      <Text style={s.heading}>{q ? 'Search results' : 'Dua library'}</Text>
      {!list.length && <Text style={s.note}>No matches. Try a different name.</Text>}
      <View style={s.panel}>
        {list.map((c) => (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            style={[s.item, s.spread]}
            onPress={() => open(c.id)}
          >
            <View style={s.circle}>
              <Icon name={icons[c.icon] ?? 'heart'} size={19} color={forest} />
            </View>
            <View style={s.flex}>
              <Text style={s.name}>{c.title}</Text>
              <Text style={s.note}>{c.description}</Text>
            </View>
            <Icon name="chevron-right" color={forest} size={18} />
          </Pressable>
        ))}
      </View>
    </>
  )
}

function Event({ event, now }: { event: FeedEvent; now: string }) {
  const [failed, setFailed] = useState(false)
  const [loaded, load] = useState(false)
  const [zoom, open] = useState(false)
  const size = useWindowDimensions()
  return (
    <View style={s.panel}>
      {event.image_url?.startsWith('https://') && !failed && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'View full flyer: ' + event.title}
            disabled={!loaded}
            onPress={() => open(true)}
          >
            <Image
              onLoad={() => load(true)}
              source={{ uri: event.image_url }}
              accessibilityLabel={event.title + ' flyer'}
              style={{ aspectRatio: 4 / 3, width: '100%', backgroundColor: '#F1F0E9' }}
              contentFit="contain"
              onError={() => setFailed(true)}
            />
            <View
              style={[
                s.row,
                {
                  position: 'absolute',
                  right: 12,
                  bottom: 12,
                  borderRadius: 30,
                  backgroundColor: 'white',
                  padding: 10,
                },
              ]}
            >
              <Icon name="zoom-in" size={15} color={forest} />
              <Text style={s.note}>{loaded ? 'Full flyer' : 'Loading flyer…'}</Text>
            </View>
          </Pressable>
          {zoom && (
            <Modal visible animationType="fade" onRequestClose={() => open(false)}>
              <SafeAreaView style={[s.bg, { paddingHorizontal: 16, gap: 12, paddingBottom: 12 }]}>
                <View style={s.spread}>
                  <Text style={[s.name, s.flex]}>{event.title}</Text>
                  <Button label="Close flyer" onPress={() => open(false)} />
                </View>
                <Text style={s.note}>
                  Full flyer from {event.source_name}. Confirm the schedule with the organizer.
                </Text>
                <ScrollView style={s.flex} maximumZoomScale={5} minimumZoomScale={1} centerContent>
                  <Image
                    contentFit="contain"
                    accessibilityLabel={event.title + ' full flyer'}
                    source={{ uri: event.image_url }}
                    style={{ width: size.width - 32, height: Math.max(180, size.height - 340) }}
                  />
                </ScrollView>
                <Button
                  label="Open original flyer to zoom"
                  icon="zoom-in"
                  onPress={() => openURL(event.image_url!)}
                />
                <Button
                  label="View organizer details"
                  strong
                  icon="external-link"
                  onPress={() => openURL(event.source_url)}
                />
              </SafeAreaView>
            </Modal>
          )}
        </>
      )}
      <View style={[s.item, { gap: 9 }]}>
        <Text style={s.over}>{event.source_name}</Text>
        <Text style={s.heading}>{event.title}</Text>
        {!!event.event_time && (
          <View style={s.row}>
            <Icon name="calendar" size={16} color={muted} />
            <Text style={[s.text, s.flex]}>{event.event_time}</Text>
          </View>
        )}
        {!!event.location && (
          <View style={s.row}>
            <Icon name="map-pin" size={16} color={muted} />
            <Text style={[s.text, s.flex]}>{event.location}</Text>
          </View>
        )}
        {!!event.speakers && (
          <View style={s.row}>
            <Icon name="mic" size={16} color={muted} />
            <Text style={[s.text, s.flex]}>{event.speakers}</Text>
          </View>
        )}
        {!!event.description && !/^tap (?:here )?to view/i.test(event.description) && (
          <Text style={s.text} numberOfLines={4}>
            {event.description}
          </Text>
        )}
        <Text style={s.note}>{freshnessLabel(event, now)}</Text>
        <Button
          icon="external-link"
          label="Organizer details"
          onPress={() => openURL(event.source_url)}
        />
      </View>
    </View>
  )
}
export function Updates({ events, now }: { events?: FeedEvent[] | null; now: Date }) {
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(8)
  const today = dallasDate(now)
  const [source, filter] = useState('all')
  const [picker, pick] = useState(false)
  const listings = useMemo(
    () =>
      prepareFeed(
        [...(events ?? []), ...epicRecurringEvents.map((e) => ({ ...e, curated: true }))],
        today,
      ),
    [events, today],
  )
  const sources = [...new Set(listings.map((e) => e.source_name))].sort()
  const list = filterFeed(listings, q, source)
  function choose(value: string) {
    filter(value)
    pick(false)
    setLimit(8)
  }
  return (
    <>
      <Text style={s.title}>Updates</Text>
      <Text style={s.note}>Events at local masjids · Central time</Text>
      {!events && (
        <Text style={[s.note, s.warn]}>
          Only saved recurring listings are available. Check with the organizer.
        </Text>
      )}
      <Search
        value={q}
        onChange={(text) => {
          setQ(text)
          setLimit(8)
        }}
        label="Search events, speakers or masjids"
      />
      <Button
        label={source === 'all' ? 'All masjids' : source}
        icon="filter"
        onPress={() => pick(true)}
      />
      {picker && (
        <Sheet label="Close" close={() => pick(false)}>
          <Text style={s.heading}>Filter by masjid</Text>
          {['all', ...sources].map((v) => (
            <Button
              key={v}
              label={v === 'all' ? 'All masjids' : v}
              strong={v === source}
              onPress={() => choose(v)}
            />
          ))}
        </Sheet>
      )}
      <View style={s.spread}>
        <Text style={s.note}>
          {list.length} {list.length === 1 ? 'listing' : 'listings'}
        </Text>
        {(!!q || source !== 'all') && (
          <Button
            label="Clear filters"
            onPress={() => {
              setQ('')
              choose('all')
            }}
          />
        )}
      </View>
      {!list.length && (
        <View style={s.card}>
          <Text style={s.name}>
            {listings.length ? 'No matching updates' : 'No upcoming listings available'}
          </Text>
          <Text style={s.note}>
            {listings.length
              ? 'Try another search or masjid.'
              : 'Check your masjid’s website for the latest events.'}
          </Text>
        </View>
      )}
      {list.slice(0, limit).map((e, i) => (
        <View key={e.id} style={s.gap}>
          {(i === 0 || list[i - 1].event_date !== e.event_date) && (
            <Text style={[s.name, { color: muted }]}>{dateHeading(e.event_date, today)}</Text>
          )}
          {!e.event_date && (i === 0 || !!list[i - 1].event_date) && (
            <Text style={s.note}>
              These listings do not supply a confirmed event date. Check the flyer or organizer
              before attending.
            </Text>
          )}
          <Event event={e} now={now.toISOString()} />
        </View>
      ))}
      {limit < list.length && (
        <Button label="Show more events" onPress={() => setLimit((n) => n + 8)} />
      )}
    </>
  )
}
