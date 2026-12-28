import { useState, type ReactNode } from 'react'
import {
  Modal,
  View,
  ScrollView,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  StyleSheet,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { art, Button, forest, Icon, s, sage } from './ui'
import { ivory, rim, h } from './Courtyard'
import { useReducedMotion } from './Motion'
import { PageStrip } from './PageStrip'

export function Sheet({
  children,
  close,
  label,
  title = 'IqamaTime',
  action,
  locked = false,
  paged = false,
}: {
  children: ReactNode
  close: () => void
  label?: string
  title?: string
  action?: ReactNode
  locked?: boolean
  paged?: boolean
}) {
  const reduced = useReducedMotion()
  const ios = Platform.OS === 'ios'
  const insets = useSafeAreaInsets()
  const dismiss = () => {
    if (!locked) close()
  }
  return (
    <Modal
      visible
      transparent={!ios}
      presentationStyle={ios ? 'pageSheet' : 'overFullScreen'}
      allowSwipeDismissal={ios && !locked}
      animationType={reduced ? 'none' : ios ? 'slide' : 'fade'}
      onRequestClose={dismiss}
    >
      <View style={ios ? s.flex : styles.backdrop}>
        {!ios && <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={dismiss} />}
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={dismiss}
          style={[styles.surface, !ios && styles.floating, !ios && paged && { height: '94%' }]}
        >
          {ios && <View style={styles.grabber} />}
          <View style={[s.spread, styles.bar]}>
            <Text accessibilityRole="header" style={[s.flex, label ? s.heading : h.heading]}>
              {title}
            </Text>
            {action}
            {label ? (
              <Button label={label} onPress={dismiss} disabled={locked} />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={'Close ' + title}
                onPress={dismiss}
                style={({ pressed }) => [h.directions, pressed && { opacity: 0.65 }]}
              >
                <Icon name="x" size={19} color={forest} />
              </Pressable>
            )}
          </View>
          {paged ? (
            children
          ) : (
            <ScrollView
              automaticallyAdjustKeyboardInsets
              keyboardDismissMode={ios ? 'interactive' : 'on-drag'}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                paddingHorizontal: 20,
                paddingTop: 6,
                paddingBottom: Math.max(insets.bottom, 24),
                gap: 12,
              }}
            >
              {children}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  )
}

const steps = [
  {
    title: 'Welcome to IqamaTime',
    text: 'The adhan marks the start of prayer time. Iqama is when the congregation begins. On Home, compare iqama times across Dallas–Fort Worth.',
    art: art.dhuhr,
    icon: 'clock',
    hint: 'Adhan and iqama',
  },
  {
    title: 'See another prayer',
    text: 'Swipe left or right on Home, or tap a prayer by name. Tap a masjid to see its full schedule and get directions.',
    art: art.asr,
    icon: 'repeat',
    hint: 'Swipe between prayers',
  },
  {
    title: 'Choose your masjids',
    text: 'Tap DFW Masjids and search by name or city. Tap a masjid to save it as a favorite. Pull down to close the list. Use Show all to see every masjid again.',
    art: art.jummah,
    icon: 'map-pin',
    hint: 'DFW Masjids',
  },
  {
    title: 'After your prayer',
    text: 'Tap “I prayed at the masjid” on Home to record a visit in Progress. In Dhikr, choose a collection and tap each card to count. You can do both without an account.',
    art: art.evening,
    icon: 'book-open',
    hint: 'Progress and Dhikr',
  },
] as const

export function Guide({ finish }: { finish: () => void }) {
  const [step, setStep] = useState(0)
  const { height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const last = step === steps.length - 1
  return (
    <Sheet label={last ? 'Done' : 'Skip'} close={finish} paged>
      <View
        style={styles.steps}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 1, max: steps.length, now: step + 1 }}
      >
        {steps.map(({ title }, i) => (
          <View key={title} style={[styles.step, i <= step && { backgroundColor: forest }]} />
        ))}
      </View>
      <PageStrip index={step} count={steps.length} onChange={setStep}>
        {(i, active) => {
          const item = steps[i]
          return (
            <ScrollView
              scrollsToTop={active}
              directionalLockEnabled
              contentContainerStyle={styles.page}
              alwaysBounceVertical={false}
            >
              <View style={[styles.art, { height: Math.max(138, Math.min(324, height * 0.32)) }]}>
                <Image
                  source={item.art}
                  testID={active ? 'guide-image' : undefined}
                  accessible={false}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
                <LinearGradient
                  colors={['#092A2100', '#092A21E6']}
                  style={StyleSheet.absoluteFill}
                />
                <View style={s.row}>
                  <Icon name={item.icon} size={19} color="#FFE2A6" />
                  <Text style={[s.label, s.white, { flexShrink: 1 }]}>{item.hint}</Text>
                </View>
              </View>
              <Text accessibilityRole="header" style={s.heading}>
                {item.title}
              </Text>
              <Text style={[s.text, { fontSize: 17, lineHeight: 25 }]}>{item.text}</Text>
            </ScrollView>
          )
        }}
      </PageStrip>
      <View style={[s.spread, styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {step > 0 && <Button icon="chevron-left" label="Back" onPress={() => setStep(step - 1)} />}
        <Text accessibilityLiveRegion="polite" style={s.note}>
          {step + 1} of {steps.length}
        </Text>
        <Button
          strong
          label={last ? 'Get started' : 'Continue'}
          onPress={() => (last ? finish() : setStep(step + 1))}
        />
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  surface: { flex: 1, backgroundColor: ivory },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    backgroundColor: '#0A1D1870',
    padding: 12,
  },
  floating: {
    flexBasis: 'auto',
    maxHeight: '95%',
    width: '100%',
    maxWidth: 530,
    borderRadius: 28,
    overflow: 'hidden',
  },
  grabber: {
    height: 5,
    width: 38,
    borderRadius: 3,
    alignSelf: 'center',
    marginTop: 9,
    backgroundColor: '#C6C6BE',
  },
  bar: { paddingHorizontal: 20, paddingVertical: 12 },
  page: { paddingHorizontal: 20, gap: 16, paddingBottom: 16 },
  art: {
    borderRadius: 22,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 18,
    backgroundColor: forest,
  },
  steps: { flexDirection: 'row', gap: 6, paddingHorizontal: 20, marginBottom: 18 },
  step: { flex: 1, height: 4, backgroundColor: sage, borderRadius: 2 },
  footer: {
    padding: 20,
    borderTopColor: rim,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexWrap: 'wrap',
  },
})
