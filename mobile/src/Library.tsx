import { useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Image } from 'expo-image'
import * as Haptics from 'expo-haptics'
import {
  DHIKR_DETAIL_CONTENT,
  DHIKR_HERO_CARD,
  DHIKR_SECTIONS,
  type DhikrDetail,
  type RepeatableItem,
} from '../../lib/dhikr-data'
import { POST_SALAH_DHIKR_DETAIL } from '../../lib/post-salah-dhikr'
import { MORNING_ADHKAR_DETAIL, EVENING_ADHKAR_DETAIL } from '../../lib/morning-evening-adhkar'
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

const details: Record<string, DhikrDetail> = {
  ...DHIKR_DETAIL_CONTENT,
  'post-salah': POST_SALAH_DHIKR_DETAIL,
  morning: MORNING_ADHKAR_DETAIL,
  evening: EVENING_ADHKAR_DETAIL,
}
const cards = [DHIKR_HERO_CARD, ...DHIKR_SECTIONS.flatMap((section) => section.cards)]
export function Library({ open }: { open: (slug: string) => void }) {
  const [q, setQ] = useState('')
  const list = cards.filter((c) =>
    q.trim()
      ? (c.title + ' ' + c.description).toLowerCase().includes(q.toLowerCase().trim())
      : !['morning', 'evening', 'post-salah'].includes(c.id),
  )
  return (
    <>
      <Text style={s.title}>Dhikr</Text>
      <Search label="Search dhikr and duas" value={q} onChange={setQ} />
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
          <View style={s.row}>
            {(['morning', 'evening'] as const).map((id) => (
              <Pressable key={id} style={s.flex} accessibilityRole="button" onPress={() => open(id)}>
                <View style={s.panel}>
                  <Image source={art[id]} style={{ height: 90 }} />
                  <Text style={[s.name, { paddingHorizontal: 12, paddingBottom: 14, paddingTop: 10 }]}>
                    {id === 'morning' ? 'Morning' : 'Evening'}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </>
      )}
      <Text style={s.heading}>{q ? 'Search results' : 'Dua library'}</Text>
      {!list.length && <Text style={s.note}>No matches found.</Text>}
      <View style={s.panel}>
        {list.map((c) => (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            style={[s.item, s.spread]}
            onPress={() => open(c.id)}
          >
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

function Counter({ items }: { items: RepeatableItem[] }) {
  const [count, setCount] = useState(0)
  const total = items.reduce((n, item) => n + item.targetCount, 0)
  let before = 0
  const item = items.find((i) => {
    if (count < before + i.targetCount || i === items[items.length - 1]) return true
    before += i.targetCount
    return false
  })!
  const done = count >= total
  return (
    <View style={s.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          item.transliteration + ' counter, ' + (count - before) + ' of ' + item.targetCount
        }
        accessibilityState={{ disabled: done }}
        disabled={done}
        style={s.gap}
        onPress={() => {
          setCount((n) => Math.min(n + 1, total))
          void Haptics.selectionAsync().catch(() => {})
        }}
      >
        <Text style={s.over}>
          {items.length > 1
            ? 'Tasbih · ' + count + ' / ' + total
            : 'Recite ' + item.targetCount + (item.targetCount === 1 ? ' time' : ' times')}
        </Text>
        {!!item.arabic && (
          <Text
            accessibilityLanguage="ar"
            style={{
              writingDirection: 'rtl',
              textAlign: 'right',
              fontSize: 28,
              lineHeight: 54,
              color: forest,
            }}
          >
            {item.arabic}
          </Text>
        )}
        <Text style={s.name}>{item.transliteration}</Text>
        <Text style={s.text}>{item.translation}</Text>
        <View style={{ height: 5, backgroundColor: sage, borderRadius: 8 }}>
          <View
            style={{
              backgroundColor: forest,
              borderRadius: 8,
              height: 5,
              width: ((count * 100) / total + '%') as `${number}%`,
            }}
          />
        </View>
        <View style={s.spread}>
          <Text style={s.label}>{done ? '✓ Complete' : 'Tap card to count'}</Text>
          <Text style={s.name}>
            {count - before} / {item.targetCount}
          </Text>
        </View>
      </Pressable>
      {count > 0 && <Button label="Reset count" icon="rotate-ccw" onPress={() => setCount(0)} />}
    </View>
  )
}
export function Reading({ slug }: { slug: string }) {
  const d = details[slug]
  const groups = d.items.map((i) => [i])
  if (d.tasbihGroup?.length) groups.splice(d.tasbihGroupIndex ?? groups.length, 0, d.tasbihGroup)
  return (
    <>
      <Text style={s.heading}>{d.title}</Text>
      <Text style={s.note}>{d.description}</Text>
      {groups.map((g) => (
        <Counter items={g} key={g[0].id} />
      ))}
    </>
  )
}

function Event({ event, now }: { event: FeedEvent; now: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <View style={s.panel}>
      {event.image_url?.startsWith('https://') && !failed && (
        <Image
          source={{ uri: event.image_url }}
          accessibilityLabel={event.title + ' flyer'}
          style={{ height: 220, backgroundColor: '#F1F0E9' }}
          contentFit="contain"
          onError={() => setFailed(true)}
        />
      )}
      <View style={[s.item, { gap: 9 }]}>
        <Text style={s.over}>{event.source_name}</Text>
        <Text style={s.heading}>{event.title}</Text>
        {!!event.event_time && <Text style={s.name}>{event.event_time}</Text>}
        {!!event.location && <Text style={s.note}>{event.location}</Text>}
        {!!event.speakers && <Text style={s.text}>{event.speakers}</Text>}
        {!!event.description && (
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
  const list = useMemo(
    () =>
      filterFeed(
        prepareFeed(
          [...(events ?? []), ...epicRecurringEvents.map((e) => ({ ...e, curated: true }))],
          today,
        ),
        q,
        'all',
      ),
    [events, today, q],
  )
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
      {!list.length && <Text style={s.note}>No events match this search.</Text>}
      {list.slice(0, limit).map((e, i) => (
        <View key={e.id} style={s.gap}>
          {(i === 0 || list[i - 1].event_date !== e.event_date) && (
            <Text style={[s.name, { color: muted }]}>{dateHeading(e.event_date, today)}</Text>
          )}
          <Event event={e} now={now.toISOString()} />
        </View>
      ))}
      {limit < list.length && <Button label="Show more events" onPress={() => setLimit((n) => n + 8)} />}
    </>
  )
}
