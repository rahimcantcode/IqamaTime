import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import {
  Animated,
  Pressable,
  Text,
  View,
  type ScrollView,
  StyleSheet,
  AccessibilityInfo,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { Image } from 'expo-image'
import { useFonts } from 'expo-font'
import * as Haptics from 'expo-haptics'
import { Reveal, useReducedMotion } from './Motion'
import { art, Button, forest, Icon, muted, s, sage, gold, line } from './ui'
import { DHIKR_DETAIL_CONTENT, type DhikrDetail, type RepeatableItem } from '../../lib/dhikr-data'
import { POST_SALAH_DHIKR_DETAIL } from '../../lib/post-salah-dhikr'
import { MORNING_ADHKAR_DETAIL, EVENING_ADHKAR_DETAIL } from '../../lib/morning-evening-adhkar'
const details: Record<string, DhikrDetail> = {
  ...DHIKR_DETAIL_CONTENT,
  'post-salah': POST_SALAH_DHIKR_DETAIL,
  morning: MORNING_ADHKAR_DETAIL,
  evening: EVENING_ADHKAR_DETAIL,
}

export function readingTitle(slug: string) {
  return details[slug]?.title ?? 'Dhikr'
}

const styles = StyleSheet.create({
  label: {
    fontSize: 10,
    fontWeight: '600',
    color: muted,
    textTransform: 'uppercase',
    letterSpacing: 0.85,
    marginBottom: 4,
  },
  hint: { fontSize: 12, fontWeight: '500', color: muted, lineHeight: 18 },
  body: { padding: 19, gap: 18 },
  small: { fontSize: 13, lineHeight: 24, color: forest },
  control: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1f293710',
    borderRadius: 25,
  },
  number: { fontVariant: ['tabular-nums'], fontSize: 14, color: forest, fontWeight: '700' },
  bottom: {
    borderTopWidth: 1,
    borderTopColor: line,
    paddingTop: 14,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
})
function Words({ item, font }: { item: RepeatableItem; font: boolean }) {
  const long = (item.arabic?.length ?? 0) > 100
  return (
    <View style={{ gap: 18 }}>
      {item.arabic
        ?.split(/\n\s*\n/)
        .filter(Boolean)
        .map((part, i) => (
          <Text
            key={i}
            accessibilityLanguage="ar"
            style={{
              writingDirection: 'rtl',
              fontFamily: font ? 'Naskh' : undefined,
              textAlign: long ? 'right' : 'center',
              fontSize: 25,
              lineHeight: 54,
              paddingVertical: 7,
              color: '#202923',
            }}
          >
            {part}
          </Text>
        ))}
      <View>
        <Text style={styles.label}>Transliteration / title</Text>
        <Text style={[styles.small, { fontWeight: '500' }]}>{item.transliteration}</Text>
      </View>
      <View>
        <Text style={styles.label}>Meaning / guidance</Text>
        <Text style={[styles.small, { color: '#51584e' }]}>{item.translation}</Text>
      </View>
    </View>
  )
}
function Liquid({
  progress,
  accent,
  reduced,
  group = false,
  complete = false,
}: {
  progress: number
  accent: string
  reduced: boolean
  group?: boolean
  complete?: boolean
}) {
  const fill = useRef(new Animated.Value(0)).current
  const wave = useRef(new Animated.Value(1)).current
  useEffect(() => {
    if (reduced) {
      fill.setValue(progress)
      return
    }
    const a = Animated.spring(fill, {
      toValue: progress,
      stiffness: group ? 260 : 280,
      damping: group ? 30 : 32,
      mass: 1,
      useNativeDriver: true,
      isInteraction: false,
      overshootClamping: true,
    })
    a.start()
    return () => a.stop()
  }, [fill, progress, reduced, group])
  const ripple = group && progress > 0 && !complete
  useEffect(() => {
    if (reduced || !ripple) return
    const a = Animated.loop(
      Animated.sequence(
        [1.06, 0.97, 1.03, 1].map((toValue) =>
          Animated.timing(wave, {
            toValue,
            duration: 700,
            isInteraction: false,
            useNativeDriver: true,
          }),
        ),
      ),
    )
    a.start()
    return () => a.stop()
  }, [ripple, wave, reduced])
  const color = group ? (complete ? '#C8A9514D' : '#C8A95126') : accent + (complete ? '26' : '14')
  return (
    <Animated.View
      pointerEvents="none"
      testID="liquid-fill"
      style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        top: 0,
        transformOrigin: 'center bottom',
        transform: [{ scaleY: fill }],
        backgroundColor: color,
      }}
    >
      {ripple && (
        <Animated.View
          style={{
            height: 8,
            backgroundColor: color,
            borderRadius: 8,
            transform: [{ scaleX: wave }],
          }}
        />
      )}
    </Animated.View>
  )
}
function Control({
  label,
  disabled,
  onPress,
  children,
  color,
}: {
  label: string
  disabled: boolean
  onPress: () => void
  children: ReactNode
  color?: string
}) {
  const reduced = useReducedMotion()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.control,
        color ? { backgroundColor: color + '20' } : {},
        { opacity: disabled ? 0.32 : 1, transform: [{ scale: pressed && !reduced ? 0.96 : 1 }] },
      ]}
    >
      {children}
    </Pressable>
  )
}
const haptic = () => {
  void Haptics.selectionAsync().catch(() => {})
}
type CardProps = { font: boolean; reduced: boolean; counter: boolean }
function Single({
  item,
  position,
  font,
  counter,
  reduced,
  next,
  cancel,
}: { item: RepeatableItem; position?: number; next: () => void; cancel: () => void } & CardProps) {
  const [count, setCount] = useState(0)
  const current = useRef(0)
  const done = count >= item.targetCount
  const increment = () => {
    if (current.current >= item.targetCount) return
    cancel()
    setCount(++current.current)
    haptic()
    if (counter && current.current === item.targetCount) next()
  }
  const reset = () => {
    cancel()
    current.current = 0
    setCount(0)
  }
  return (
    <View
      testID={'dhikr-' + item.id}
      style={[s.panel, { borderColor: done ? item.accent + '60' : '#e7e2d8' }]}
    >
      {counter && (
        <Liquid
          progress={count / item.targetCount}
          accent={item.accent}
          complete={done}
          reduced={reduced}
        />
      )}
      {counter && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            item.transliteration + ' counter, ' + count + ' of ' + item.targetCount + ' completed.'
          }
          disabled={done}
          onPress={increment}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View pointerEvents="box-none" style={styles.body}>
        <View pointerEvents={counter ? 'none' : 'auto'} style={{ gap: 18 }}>
          {position !== undefined && (
            <View style={[s.spread, { flexWrap: 'wrap' }]}>
              <Text style={styles.hint}>Remembrance {position}</Text>
              <Text
                style={[
                  styles.hint,
                  {
                    paddingVertical: 5,
                    paddingHorizontal: 11,
                    backgroundColor: item.accent + '18',
                    borderRadius: 15,
                    overflow: 'hidden',
                    color: forest,
                  },
                ]}
              >
                Recite {item.targetCount === 1 ? 'once' : item.targetCount + ' times'}
              </Text>
            </View>
          )}
          <Words item={item} font={font} />
        </View>
        <View pointerEvents="box-none" style={styles.bottom}>
          <Text
            pointerEvents="none"
            accessibilityLiveRegion="polite"
            style={[styles.hint, { flexShrink: 1 }]}
          >
            {done ? '✓ Complete' : counter ? 'Tap card to count' : 'Your count'}
          </Text>
          <View pointerEvents="box-none" style={[s.row, { gap: 7 }]}>
            <Control
              label={'Reset ' + item.transliteration + ' count'}
              disabled={!count}
              onPress={reset}
            >
              <Icon name="rotate-ccw" color={muted} size={16} />
            </Control>
            <Text pointerEvents="none" style={styles.number}>
              {count} / {item.targetCount}
            </Text>
            {!counter && (
              <Control
                label={'Increment ' + item.transliteration + ' count'}
                disabled={done}
                color={item.accent}
                onPress={increment}
              >
                <Icon name="plus" color={forest} size={20} />
              </Control>
            )}
          </View>
        </View>
      </View>
    </View>
  )
}
function Phase({ active, done, reduced }: { active: boolean; done: boolean; reduced: boolean }) {
  const value = useRef(new Animated.Value(active ? 1 : 1 / 3)).current
  useEffect(() => {
    const toValue = active ? 1 : 1 / 3
    if (reduced) {
      value.setValue(toValue)
      return
    }
    const a = Animated.spring(value, {
      toValue,
      stiffness: 400,
      damping: 30,
      mass: 1,
      useNativeDriver: true,
      isInteraction: false,
      overshootClamping: true,
    })
    a.start()
    return () => a.stop()
  }, [active, value, reduced])
  return (
    <Animated.View
      style={{
        width: 24,
        transform: [{ scaleX: value }],
        height: 8,
        borderRadius: 5,
        backgroundColor: active || done ? '#C8A951' : '#E2E5DF',
      }}
    />
  )
}
function Tasbih({
  items,
  font,
  counter,
  reduced,
  cancel,
}: { items: RepeatableItem[]; cancel: () => void } & CardProps) {
  const [phase, setPhase] = useState(0)
  const [count, setCount] = useState(0)
  const current = useRef(0)
  const done = phase >= items.length
  const item = items[Math.min(items.length - 1, phase)]
  const full = count >= item.targetCount
  useEffect(() => {
    if (done || !counter || !full) return
    const timer = setTimeout(() => {
      current.current = 0
      setCount(0)
      setPhase(phase + 1)
      if (phase === items.length - 1) AccessibilityInfo.announceForAccessibility('All complete')
    }, 700)
    return () => clearTimeout(timer)
  }, [phase, full, done, counter, items.length])
  function reset() {
    current.current = 0
    setPhase(0)
    setCount(0)
    cancel()
  }
  function tap() {
    if (done || current.current >= item.targetCount) return
    cancel()
    setCount(++current.current)
    haptic()
  }
  return (
    <>
      <View
        style={[
          s.panel,
          { display: counter ? 'flex' : 'none', borderColor: done ? '#C8A95188' : line },
        ]}
      >
        <Liquid
          group
          progress={done ? 1 : count / item.targetCount}
          accent="#C8A951"
          complete={done}
          reduced={reduced}
        />
        <View style={styles.body}>
          <Text style={[styles.hint, s.center]}>
            Tasbih set · {done ? 'Complete' : 'Part ' + (phase + 1) + ' of ' + items.length}
          </Text>
          <View style={[s.row, { justifyContent: 'center', gap: 8 }]}>
            {items.map((entry, i) => (
              <Phase key={entry.id} active={i === phase} done={i < phase} reduced={reduced} />
            ))}
          </View>
          <Reveal slide key={phase} reduced={reduced}>
            <Words item={item} font={font} />
          </Reveal>
          <Text accessibilityLiveRegion="polite" style={[styles.number, s.center, { color: gold }]}>
            {done ? '✓ All Complete' : count + ' / ' + item.targetCount}
          </Text>
          {done && <Button icon="rotate-ccw" label="Reset tasbih counter" onPress={reset} />}
        </View>
        {!done && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              'Tasbih group: ' + item.transliteration + ', ' + count + ' of ' + item.targetCount
            }
            disabled={full}
            onPress={tap}
            style={StyleSheet.absoluteFill}
          />
        )}
        {!done && (phase > 0 || count > 0) && (
          <View style={{ position: 'absolute', top: 6, right: 6 }}>
            <Control label="Reset tasbih" disabled={false} onPress={reset}>
              <Icon name="rotate-ccw" color={forest} size={16} />
            </Control>
          </View>
        )}
      </View>
      <View
        style={[s.panel, { display: counter ? 'none' : 'flex', gap: 1, backgroundColor: line }]}
      >
        {items.map((i) => (
          <Single
            key={i.id}
            item={i}
            font={font}
            reduced={reduced}
            counter={false}
            cancel={cancel}
            next={() => {}}
          />
        ))}
      </View>
    </>
  )
}
export function Reading({
  slug,
  scroll,
  drag,
  height,
}: {
  slug: string
  height: RefObject<number>
  scroll: RefObject<React.ComponentRef<typeof ScrollView> | null>
  drag: RefObject<(() => void) | null>
}) {
  const d = details[slug]
  const [counter, setMode] = useState(true)
  const [sequence, expand] = useState(false)
  const [font] = useFonts({
    Naskh: require('@expo-google-fonts/noto-naskh-arabic/400Regular/NotoNaskhArabic_400Regular.ttf'),
  })
  const reduced = useReducedMotion()
  const cards = useRef<Record<number, React.ComponentRef<typeof View> | null>>({})
  const generation = useRef(0)

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  function cancel() {
    generation.current++
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  useEffect(() => {
    drag.current = cancel
    return () => {
      cancel()
      drag.current = null
    }
  }, [drag])
  function go(index: number) {
    cancel()
    // The sequence, font and text size can change offsets after the first layout.
    const inner = scroll.current?.getInnerViewRef()
    const id = generation.current
    if (!inner) return
    cards.current[index]?.measureLayout(inner, (_, y) => {
      if (id === generation.current)
        scroll.current?.scrollTo({ y: Math.max(0, y - height.current * 0.2), animated: !reduced })
    })
  }
  const split = d.tasbihGroupIndex ?? d.items.length
  const groups: (RepeatableItem | null)[] = [...d.items]
  if (d.tasbihGroup?.length) groups.splice(split, 0, null)
  return (
    <>
      <View style={s.gap}>
        {['going-to-masjid', 'entering-masjid', 'leaving-masjid'].includes(slug) && (
          <View
            style={{
              width: 148,
              height: 148,
              alignSelf: 'center',
              borderTopLeftRadius: 80,
              borderTopRightRadius: 80,
              overflow: 'hidden',
            }}
          >
            <Image source={art.window} style={StyleSheet.absoluteFill} />
            <LinearGradient
              colors={['transparent', '#F8F6EF']}
              style={[StyleSheet.absoluteFill, { top: 100 }]}
            />
          </View>
        )}
        <View style={s.row}>
          <LinearGradient
            colors={['transparent', '#BA9559']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1, height: 1 }}
          />
          <Image source={art.star} style={{ width: 32, height: 32 }} />
          <LinearGradient
            colors={['#BA9559', 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1, height: 1 }}
          />
        </View>
        <Text style={s.note}>{d.description}</Text>
        <View
          style={{
            alignSelf: 'flex-start',
            flexDirection: 'row',
            padding: 3,
            borderRadius: 32,
            backgroundColor: '#1f293710',
          }}
        >
          {[false, true].map((v) => (
            <Pressable
              key={String(v)}
              accessibilityRole="button"
              accessibilityState={{ selected: counter === v }}
              onPress={() => {
                cancel()
                setMode(v)
              }}
              style={{
                borderRadius: 24,
                paddingHorizontal: 23,
                minHeight: 44,
                justifyContent: 'center',
                backgroundColor: counter === v ? 'white' : 'transparent',
              }}
            >
              <Text style={s.label}>{v ? 'Counter' : 'Read'}</Text>
            </Pressable>
          ))}
        </View>
        {d.sequence && (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: sequence }}
              onPress={() => {
                cancel()
                expand(!sequence)
              }}
              style={[s.spread, { minHeight: 44 }]}
            >
              <Text style={s.over}>Suggested Sequence</Text>
              <Icon name={sequence ? 'chevron-up' : 'chevron-down'} color={forest} size={18} />
            </Pressable>
            {sequence && (
              <View style={s.panel}>
                {d.sequence.map((step, i) => (
                  <View key={step.id} style={[s.item, s.row]}>
                    <View
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: '#C8A9511F',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={[s.label, { color: gold }]}>{i + 1}</Text>
                    </View>
                    <View style={s.flex}>
                      <View style={[s.row, { flexWrap: 'wrap', gap: 5 }]}>
                        <Text style={[s.label, { flexShrink: 1 }]}>{step.title}</Text>
                        {!!step.tag && (
                          <Text
                            style={[
                              styles.hint,
                              {
                                color: forest,
                                backgroundColor: sage,
                                borderRadius: 12,
                                overflow: 'hidden',
                                paddingHorizontal: 8,
                                fontSize: 11,
                              },
                            ]}
                          >
                            {step.tag}
                          </Text>
                        )}
                      </View>
                      <Text style={s.note}>{step.description}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
        {d.tasbihGroup && <Button label="Start Tasbih" icon="star" onPress={() => go(split)} />}
      </View>
      {groups.map((item, i) => (
        <View
          key={item?.id ?? 'group'}
          collapsable={false}
          ref={(node) => {
            cards.current[i] = node
          }}
        >
          {item ? (
            <Single
              item={item}
              position={i > split ? i : i + 1}
              counter={counter}
              font={font}
              reduced={reduced}
              cancel={cancel}
              next={() => {
                if (i + 1 < groups.length) timer.current = setTimeout(() => go(i + 1), 300)
              }}
            />
          ) : (
            <Tasbih
              items={d.tasbihGroup!}
              counter={counter}
              font={font}
              reduced={reduced}
              cancel={cancel}
            />
          )}
        </View>
      ))}
      <Text style={[s.note, s.center]}>
        {counter
          ? 'Tap a card to count · use reset when needed'
          : 'Use + to count each remembrance.'}
      </Text>
    </>
  )
}
