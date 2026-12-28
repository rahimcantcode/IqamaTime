import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { dallasDate } from '../lib/dallas-date'
import { Home, Masjids, Schedule, type Page } from './src/Home'
import { useHomeFonts, mint } from './src/Courtyard'
import { Qibla } from './src/Places'
import { Reading, readingTitle } from './src/Reading'
import { Library, Updates } from './src/Library'
import { Guide, Sheet } from './src/Panels'
import { useAccount, ProfileCard, Login } from './src/Account'
import { MotionProvider, Reveal, useReducedMotion } from './src/Motion'
import { Progress } from './src/Progress'
import { site } from './src/feed'
import { useFeed } from './src/useFeed'
import { Button, forest, Icon, muted, openURL, s, stamp } from './src/ui'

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
  const { width } = useWindowDimensions()
  const [tab, setTab] = useState<Tab>('Home')
  const [page, setPage] = useState<Page | 'Reading' | null>(null)
  const [slug, setSlug] = useState('')
  const feed = useFeed()
  const { now, snapshot, busy, refresh, storageIssue } = feed
  const rows = snapshot?.data.schedules ?? []
  const row = rows.find((r) => r.id === slug)
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const scrollHome = useRef<(() => void) | null>(null)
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
  const open = useCallback((p: Page | 'Reading' | null, id = '') => {
    drag.current?.()
    if (p) prior.current = position.current
    setSlug(id)
    setPage(p)
    requestAnimationFrame(() =>
      scroll.current?.scrollTo({ y: p ? 0 : prior.current, animated: false }),
    )
  }, [])
  const choose = useCallback((item: { id: string }) => open('Schedule', item.id), [open])
  const time = snapshot ? stamp(new Date(snapshot.received)) + ' CT' : ''
  const message =
    snapshot?.source === 'saved'
      ? 'Saved copy from ' + time + '. Pull down to retry.'
      : snapshot?.source === 'origin'
        ? 'Using the backup schedule service.'
        : null
  const notice = (
    <>
      {message && ['Home', 'Updates', 'Settings'].includes(tab) && (
        <Text style={[s.note, s.warn]}>{message}</Text>
      )}
      {!!book.error && !book.login && (
        <Text accessibilityRole="alert" style={[s.note, s.warn]}>
          {book.error}
        </Text>
      )}
      {!ready && !!book.error && <Button label="Retry saved data" onPress={book.retryStorage} />}
      {storageIssue && (
        <Text style={[s.note, s.warn]}>
          Storage unavailable. Changes may not be saved on this device.
        </Text>
      )}
    </>
  )
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={s.bg}>
      <StatusBar barStyle="dark-content" />
      {guide && <Guide finish={finish} />}
      {book.login && (
        <Sheet
          label="Cancel"
          locked={book.busy}
          close={() => {
            if (!book.busy) book.setLogin(false)
          }}
        >
          <Login book={book} />
        </Sheet>
      )}
      <View style={s.flex}>
        {tab === 'Home' && (
          <View
            style={StyleSheet.absoluteFill}
            pointerEvents={page ? 'none' : 'auto'}
            accessibilityElementsHidden={!!page}
            aria-hidden={!!page}
          >
            <Home
              key={dallasDate(now)}
              book={book}
              guideDone={checked && !guide}
              tasbih={() => open('Reading', 'post-salah')}
              ids={ids}
              feed={feed}
              choose={choose}
              notice={notice}
              scrollHome={scrollHome}
              visible={!page}
            />
          </View>
        )}
        {(tab !== 'Home' || page) && (
          <View style={s.bg} onAccessibilityEscape={page ? () => open(null) : undefined}>
            {page && (
              <View style={styles.navBar}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                  accessibilityHint={'Return to ' + tab}
                  hitSlop={4}
                  onPress={() => open(null)}
                  style={({ pressed }) => [styles.back, pressed && { opacity: 0.5 }]}
                >
                  <Icon name="chevron-left" size={26} color={forest} />
                  <Text style={[s.name, { fontWeight: '400' }]}>Back</Text>
                </Pressable>
                <Text
                  accessibilityRole="header"
                  numberOfLines={1}
                  style={[s.name, s.flex, s.center]}
                >
                  {page === 'Reading'
                    ? readingTitle(slug)
                    : page === 'Masjids'
                      ? 'DFW masjids'
                      : page}
                </Text>
                <View style={styles.back} pointerEvents="none" />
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
              scrollEventThrottle={32}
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
              <Reveal key={page ?? tab} reduced={reduced}>
                {notice}
                {page === 'Reading' ? (
                  <Reading key={slug} slug={slug} scroll={scroll} drag={drag} height={height} />
                ) : page === 'Masjids' ? (
                  <Masjids ids={ids} save={save} rows={rows} blocked={book.blocked} />
                ) : page === 'Schedule' ? (
                  row ? (
                    <Schedule blocked={book.blocked} row={row} now={now} ids={ids} save={save} />
                  ) : (
                    <Text style={s.note}>Schedule unavailable. Pull down to refresh.</Text>
                  )
                ) : tab === 'Dhikr' ? (
                  <Library open={(id) => open('Reading', id)} />
                ) : tab === 'Updates' ? (
                  <Updates now={now} events={snapshot?.data.events} />
                ) : tab === 'Progress' ? (
                  <Progress
                    key={book.session?.userId ?? 'guest'}
                    today={dallasDate(now)}
                    book={book}
                  />
                ) : (
                  <>
                    <Text style={s.title}>Settings</Text>
                    <ProfileCard book={book} />
                    <Button label="How to use" icon="book-open" onPress={() => showGuide(true)} />
                    <View style={s.card}>
                      <Text style={s.heading}>My masjids</Text>
                      <Text style={s.note}>
                        {ids.length
                          ? ids.length + ' favorites on this phone'
                          : 'Showing all DFW masjids'}
                      </Text>
                      <Button icon="list" label="Choose masjids" onPress={() => open('Masjids')} />
                      <Qibla settings />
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
                        All times follow Dallas. Adhan is a regional reference for Richardson. Iqama
                        times come from each masjid. Tap a masjid to check the source.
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
                        Location is optional and used in the foreground. Your coordinates stay on
                        this phone. Public schedules are cached locally. Guest data stays separate.
                        When logged in, favorites and check-ins sync with your IqamaTime profile.
                      </Text>
                      <Text style={s.note}>
                        ZIP searches go to Zippopotam.us. Event images load from organizers.
                        External links open in other apps.
                      </Text>
                      <Button
                        icon="shield"
                        label="Privacy policy"
                        onPress={() => openURL('https://iqamatime-iphone.vercel.app/privacy.html')}
                      />
                      <Button
                        icon="help-circle"
                        label="Help and support"
                        onPress={() => openURL('https://iqamatime-iphone.vercel.app/support.html')}
                      />
                      <Button
                        icon="external-link"
                        label="Open web profile"
                        onPress={() => openURL(site + '/progress')}
                      />
                    </View>
                    <Text style={[s.note, s.center]}>IqamaTime · DFW · 1.0.0</Text>
                  </>
                )}
              </Reveal>
            </ScrollView>
          </View>
        )}
      </View>
      <SafeAreaView
        edges={['bottom']}
        style={{
          flexDirection: 'row',
          backgroundColor: '#fffef9',
          borderTopColor: '#163f3522',
          borderTopWidth: 1,
          paddingVertical: 5,
          paddingHorizontal: 4,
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
              if (name === 'Home' && tab === name && !page) scrollHome.current?.()
              setTab(name)
              setPage(null)
              scroll.current?.scrollTo({ y: 0, animated: name === tab && !page && !reduced })
            }}
            style={[
              s.flex,
              { alignItems: 'center', gap: 2, minHeight: 50, justifyContent: 'center' },
            ]}
          >
            <View
              style={{
                borderRadius: 18,
                width: '88%',
                maxWidth: 58,
                height: 30,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: name === tab ? mint : 'transparent',
              }}
            >
              <Icon name={icon} size={21} color={name === tab ? forest : muted} />
            </View>
            <Text
              style={{
                fontSize: Math.max(10, Math.min(12, width * 0.0294)),
                fontFamily: name === tab ? 'InterBold' : 'InterMedium',
                color: name === tab ? forest : muted,
              }}
            >
              {name}
            </Text>
          </Pressable>
        ))}
      </SafeAreaView>
    </SafeAreaView>
  )
}
const styles = StyleSheet.create({
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F6EF',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#153F3530',
  },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 44, width: 76 },
})
export default function App() {
  const [ready, error] = useHomeFonts()
  return (
    <SafeAreaProvider>
      {ready || error ? (
        <MotionProvider>
          <Main />
        </MotionProvider>
      ) : (
        <View style={s.bg} />
      )}
    </SafeAreaProvider>
  )
}
