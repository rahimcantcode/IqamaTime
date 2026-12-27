import { useEffect, useRef, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StatusBar, Text, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { dallasDate } from '../lib/dallas-date'
import { Home, Masjids, Schedule, type Page } from './src/Home'
import { Compass } from './src/Places'
import { Reading } from './src/Reading'
import { Library, Updates } from './src/Library'
import { Guide, Sheet } from './src/Panels'
import { useAccount, ProfileCard, Login } from './src/Account'
import { Reveal, useReducedMotion } from './src/Motion'
import { Progress } from './src/Progress'
import { site } from './src/feed'
import { useFeed } from './src/useFeed'
import { Button, forest, Icon, line, muted, openURL, s, sage, stamp } from './src/ui'

const tabs = [
  ['Progress', 'trending-up'],
  ['Updates', 'bell'],
  ['Home', 'home'],
  ['Dhikr', 'book-open'],
  ['Settings', 'settings'],
] as const
type Tab = (typeof tabs)[number][0]
const guideKey = 'iqama.guide.v1'

function Main() {
  const [tab, setTab] = useState<Tab>('Home')
  const [page, setPage] = useState<Page | 'Reading' | null>(null)
  const [slug, setSlug] = useState('')
  const feed = useFeed()
  const { now, snapshot, busy, refresh, storageIssue } = feed
  const rows = snapshot?.data.schedules ?? []
  const row = rows.find((r) => r.id === slug)
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const position = useRef(0)
  const height = useRef(0)
  const prior = useRef(0)
  const drag = useRef<(() => void) | null>(null)
  const book = useAccount(dallasDate(now))
  const { ids, save, ready } = book
  const reduced = useReducedMotion()
  const [guide, showGuide] = useState(false)
  const [checked, markChecked] = useState(false)
  useEffect(() => {
    if (!ready) return
    let alive = true
    void AsyncStorage.getItem(guideKey)
      .then((value) => {
        if (alive && !value && !book.session) showGuide(true)
      })
      .catch(() => {})
      .finally(() => {
        if (alive) markChecked(true)
      })
    return () => {
      alive = false
    }
  }, [ready])
  function finish() {
    showGuide(false)
    void AsyncStorage.setItem(guideKey, 'seen').catch(() => {})
  }
  function open(p: typeof page, id = '') {
    drag.current?.()
    if (p) prior.current = position.current
    setSlug(id)
    setPage(p)
    requestAnimationFrame(() =>
      scroll.current?.scrollTo({ y: p ? 0 : prior.current, animated: false }),
    )
  }
  const time = snapshot ? stamp(new Date(snapshot.received)) + ' CT' : ''
  const message =
    snapshot?.source === 'saved'
      ? 'Saved copy from ' + time + '. Pull down to retry.'
      : snapshot?.source === 'origin'
        ? 'Using the backup schedule service.'
        : null
  return (
    <SafeAreaView style={s.bg}>
      <StatusBar barStyle="dark-content" />
      {guide && <Guide finish={finish} />}
      {book.login && (
        <Sheet
          label="Cancel"
          close={() => {
            if (!book.busy) book.setLogin(false)
          }}
        >
          <Login book={book} />
        </Sheet>
      )}
      {page && (
        <View style={[s.row, { paddingHorizontal: 16, paddingTop: 5 }]}>
          <Button label="Back" icon="chevron-left" onPress={() => open(null)} />
          <Text style={s.name}>
            {page === 'Reading' ? 'Dhikr' : page === 'Masjids' ? 'DFW masjids' : page}
          </Text>
        </View>
      )}
      <ScrollView
        ref={scroll}
        onLayout={(e) => {
          height.current = e.nativeEvent.layout.height
        }}
        onScrollBeginDrag={() => drag.current?.()}
        style={s.flex}
        contentContainerStyle={s.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        scrollEventThrottle={80}
        onScroll={(e) => {
          position.current = e.nativeEvent.contentOffset.y
        }}
        refreshControl={
          <RefreshControl
            refreshing={busy}
            onRefresh={() => {
              void refresh()
              void book.sync()
            }}
            tintColor={forest}
          />
        }
      >
        <Reveal key={tab} reduced={reduced}>
          {message && ['Home', 'Updates', 'Settings'].includes(tab) && (
            <Text style={[s.note, s.warn]}>{message}</Text>
          )}
          {!!book.error && !book.login && (
            <Text accessibilityRole="alert" style={[s.note, s.warn]}>
              {book.error}
            </Text>
          )}
          {!ready && !!book.error && (
            <Button label="Retry saved data" onPress={book.retryStorage} />
          )}
          {storageIssue && (
            <Text style={[s.note, s.warn]}>
              Storage unavailable. Changes may not be saved on this device.
            </Text>
          )}
          {tab === 'Home' && (
            <View style={{ display: page ? 'none' : 'flex', gap: 12 }}>
              <Home
                key={dallasDate(now)}
                book={book}
                guideDone={checked && !guide}
                tasbih={() => open('Reading', 'post-salah')}
                ids={ids}
                feed={feed}
                show={open}
                choose={(item) => open('Schedule', item.id)}
              />
            </View>
          )}
          {page === 'Qibla' ? (
            <Compass />
          ) : page === 'Reading' ? (
            <Reading key={slug} slug={slug} scroll={scroll} drag={drag} height={height} />
          ) : page === 'Masjids' ? (
            <Masjids ids={ids} save={save} rows={rows} blocked={book.blocked} />
          ) : page === 'Schedule' ? (
            row ? (
              <Schedule blocked={book.blocked} row={row} now={now} ids={ids} save={save} />
            ) : (
              <Text style={s.note}>Schedule unavailable. Pull down to refresh.</Text>
            )
          ) : tab === 'Home' ? null : tab === 'Dhikr' ? (
            <Library open={(id) => open('Reading', id)} />
          ) : tab === 'Updates' ? (
            <Updates now={now} events={snapshot?.data.events} />
          ) : tab === 'Progress' ? (
            <Progress key={book.session?.userId ?? 'guest'} today={dallasDate(now)} book={book} />
          ) : (
            <>
              <Text style={s.title}>Settings</Text>
              <ProfileCard book={book} />
              <Button label="How to use" icon="book-open" onPress={() => showGuide(true)} />
              <View style={s.card}>
                <Text style={s.heading}>My masjids</Text>
                <Text style={s.note}>
                  {ids.length ? ids.length + ' favorites on this phone' : 'Showing all DFW masjids'}
                </Text>
                <Button icon="list" label="Choose masjids" onPress={() => open('Masjids')} />
                <Button icon="compass" label="Find Qibla" onPress={() => open('Qibla')} />
              </View>
              <View style={s.card}>
                <Text style={s.heading}>Schedule status</Text>
                <Text style={s.text}>
                  {snapshot
                    ? rows.filter((r) => !r.friday_only).length +
                      ' daily · ' +
                      rows.filter((r) => r.friday_only).length +
                      ' Friday only · ' +
                      time
                    : 'Waiting for today’s data'}
                </Text>
                <Text style={s.note}>
                  All times follow Dallas. Adhan is a regional reference for Richardson. Iqama times
                  come from each masjid. Tap a masjid to check the source.
                </Text>
                <Button
                  icon="refresh-cw"
                  label={busy ? 'Refreshing…' : 'Refresh schedules'}
                  onPress={refresh}
                  disabled={busy}
                />
              </View>
              <View style={s.card}>
                <Text style={s.heading}>Privacy</Text>
                <Text style={s.text}>
                  Location is optional and used in the foreground. Your coordinates stay on this
                  phone. Public schedules are cached locally. Guest data stays separate. When logged
                  in, favorites and check-ins sync with your IqamaTime profile.
                </Text>
                <Text style={s.note}>
                  ZIP searches go to Zippopotam.us. Event images load from organizers. External
                  links open in other apps.
                </Text>
                <Button
                  icon="external-link"
                  label="Open web profile"
                  onPress={() => openURL(site + '/progress')}
                />
              </View>
              <Text style={[s.note, s.center]}>IqamaTime · DFW · 0.1.0</Text>
            </>
          )}
        </Reveal>
      </ScrollView>
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: '#fff',
          borderTopColor: line,
          borderTopWidth: 1,
          paddingVertical: 6,
        }}
      >
        {tabs.map(([name, icon]) => (
          <Pressable
            key={name}
            accessibilityLabel={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: name === tab }}
            onPress={() => {
              drag.current?.()
              setTab(name)
              setPage(null)
              scroll.current?.scrollTo({ y: 0, animated: false })
            }}
            style={[
              s.flex,
              { alignItems: 'center', gap: 3, minHeight: 53, justifyContent: 'center' },
            ]}
          >
            <View
              style={{
                borderRadius: 18,
                paddingHorizontal: 14,
                paddingVertical: 5,
                backgroundColor: name === tab ? sage : 'transparent',
              }}
            >
              <Icon name={icon} size={21} color={name === tab ? forest : muted} />
            </View>
            <Text
              style={{
                fontSize: 11,
                fontWeight: name === tab ? '700' : '500',
                color: name === tab ? forest : muted,
              }}
            >
              {name}
            </Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  )
}
export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  )
}
