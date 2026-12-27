import { useState, type ReactNode } from 'react'
import {
  Modal,
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Image } from 'expo-image'
import { art, Button, forest, Icon, openURL, paper, s, sage } from './ui'
import { useSwipe, Reveal, useReducedMotion } from './Motion'

export function Sheet({
  children,
  close,
  label,
}: {
  children: ReactNode
  close: () => void
  label: string
}) {
  const reduced = useReducedMotion()
  return (
    <Modal transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={close} visible>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[s.flex, { backgroundColor: '#0A1D1870' }]}>
          <Pressable
            accessibilityLabel="Close"
            onPress={close}
            style={{ position: 'absolute', inset: 0 }}
          />
          <SafeAreaView
            pointerEvents="box-none"
            style={[
              s.flex,
              { justifyContent: 'flex-end', paddingHorizontal: 12, paddingVertical: 14 },
            ]}
          >
            <View
              accessibilityViewIsModal
              style={{
                maxHeight: '95%',
                backgroundColor: paper,
                borderRadius: 28,
                overflow: 'hidden',
                alignSelf: 'center',
                width: '100%',
                maxWidth: 530,
              }}
            >
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ padding: 20, gap: 14 }}
              >
                <View style={s.spread}>
                  <Text style={[s.heading, s.flex]}>IqamaTime</Text>
                  <Button label={label} onPress={close} />
                </View>
                {children}
              </ScrollView>
            </View>
          </SafeAreaView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
const steps = [
  [
    'Welcome to IqamaTime',
    'Compare iqama times across Dallas and Fort Worth, then choose a masjid for your next prayer.',
    art.irving,
  ],
  [
    'Keep it on your Home Screen',
    Platform.OS === 'web'
      ? 'In Safari, tap Share, choose Add to Home Screen, then tap Add.'
      : 'Open IqamaTime from Expo Go during testing. You can also add the website to your Home Screen using Share in Safari.',
    art.lattice,
  ],
  [
    'Find your next prayer',
    'Search by city or explore the map. Use Nearby to choose the closest masjids by ZIP or location.',
    art.arch,
  ],
  [
    'Make it your own',
    'Create a private profile to track prayers and save preferences. You can always check times and read dhikr without signing in.',
    art.arch,
  ],
] as const
export function Guide({ finish }: { finish: () => void }) {
  const [step, set] = useState(0)
  const { height } = useWindowDimensions()
  const reduced = useReducedMotion()
  const [title, description, source] = steps[step]
  const move = (i: number) => {
    if (step + i >= steps.length) finish()
    else set(Math.max(0, step + i))
  }
  const swipe = useSwipe(move, 45)
  return (
    <Sheet label="Skip" close={finish}>
      <View {...swipe} style={s.gap}>
        <View style={{ height: 4, borderRadius: 8, backgroundColor: sage }}>
          <View
            style={{
              height: 4,
              borderRadius: 8,
              backgroundColor: forest,
              width: ((step + 1) * 25 + '%') as `${number}%`,
            }}
          />
        </View>
        <Reveal key={step} reduced={reduced} slide>
          <View
            style={{
              height: Math.min(324, height * 0.32),
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              borderRadius: 22,
            }}
          >
            <Image
              source={source}
              testID="guide-image"
              style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
              contentFit={step === 0 ? 'cover' : 'contain'}
            />
            {step === 1 && (
              <View style={{ padding: 18, borderRadius: 20, backgroundColor: forest }}>
                <Icon size={35} name="share" color="white" />
              </View>
            )}
            {step === 2 && <Icon size={39} color={forest} name="map-pin" />}
            {step === 3 && (
              <Image
                source={art.door}
                style={{
                  height: '70%',
                  width: '35%',
                  marginTop: 50,
                  borderTopLeftRadius: 100,
                  borderTopRightRadius: 100,
                }}
              />
            )}
          </View>
          {step === 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <Text
                style={s.note}
                onPress={() => openURL('https://commons.wikimedia.org/wiki/File:ICI_pic.jpg')}
              >
                Islamic Center of Irving · ICI ·{' '}
              </Text>
              <Text
                style={s.note}
                onPress={() => openURL('https://creativecommons.org/licenses/by-sa/4.0/')}
              >
                CC BY-SA 4.0 · Cropped
              </Text>
            </View>
          )}
          <Text style={s.heading}>{title}</Text>
          <Text style={s.text}>{description}</Text>
          {step === 1 && (
            <Button
              icon="external-link"
              label="Open website"
              onPress={() => openURL('https://iqamatime-v2.vercel.app')}
            />
          )}
        </Reveal>
      </View>
      <View style={s.spread}>
        {step > 0 && <Button icon="chevron-left" label="Back" onPress={() => move(-1)} />}
        <Text style={s.note}>{step + 1} of 4</Text>
        <Button strong label={step === 3 ? 'Get started' : 'Continue'} onPress={() => move(1)} />
      </View>
    </Sheet>
  )
}
