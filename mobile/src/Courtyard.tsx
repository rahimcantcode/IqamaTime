import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useFonts } from 'expo-font'
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import type { PrayerKey } from '../../types'
import { art, forest } from './ui'

// Match the website's prayer-specific crops and color stops in app/globals.css.
const scenes = {
  fajr: ['#1e2e48', '70%', '39%', 0],
  dhuhr: ['#09392f', '75%', '52%', 0],
  asr: ['#41301a', '70%', '64%', 12],
  maghrib: ['#4e212f', '50%', '51%', 34],
  isha: ['#091e34', '65%', '11%', 24],
  jummah: ['#082e27', '65%', '56%', 0],
} as const

const fonts = {
  InterRegular: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
  InterMedium: require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'),
  InterSemibold: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
  InterBold: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
  InterBlack: require('@expo-google-fonts/inter/900Black/Inter_900Black.ttf'),
}
export function useHomeFonts() {
  return useFonts(fonts)
}

export const ivory = '#fffdf8',
  rim = '#e7e2d8',
  mint = '#dfebe3',
  faded = '#686e69'
const display = Platform.OS === 'ios' ? 'Palatino-Roman' : 'Palatino, Georgia, serif'
const bold = Platform.OS === 'ios' ? 'Palatino-Bold' : display
export const h = StyleSheet.create({
  brand: {
    fontFamily: bold,
    fontWeight: '700',
    letterSpacing: -0.98,
    color: forest,
    flexShrink: 1,
  },
  arch: {
    width: 16,
    height: 21,
    borderWidth: 2,
    borderColor: '#936b30',
    borderTopLeftRadius: 11,
    borderTopRightRadius: 11,
  },
  date: {
    fontFamily: 'InterRegular',
    fontSize: 14,
    lineHeight: 21,
    color: '#53645c',
    marginBottom: 12,
  },
  hijri: {
    fontFamily: 'InterRegular',
    fontSize: 12,
    lineHeight: 16,
    color: '#59645e',
    marginVertical: 8,
    textAlign: 'center',
  },
  action: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    gap: 7,
    alignItems: 'center',
    flexDirection: 'row',
    backgroundColor: ivory,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: rim,
  },
  actionText: { fontFamily: 'InterSemibold', color: forest, fontSize: 14 },
  quick: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  heading: {
    fontFamily: display,
    letterSpacing: -0.45,
    fontSize: 23,
    color: forest,
    flexShrink: 1,
  },
  rail: { flexDirection: 'row', gap: 4, marginTop: 13, marginBottom: 6 },
  prayer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    borderColor: forest,
    backgroundColor: forest,
    paddingVertical: 9,
    gap: 3,
  },
  time: {
    fontFamily: 'InterBlack',
    fontSize: 14.25,
    lineHeight: 21,
    fontVariant: ['tabular-nums'],
    color: '#fff',
  },
  entry: {
    borderTopWidth: 1,
    borderTopColor: rim,
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    paddingVertical: 13,
  },
  name: { fontFamily: 'InterBold', fontSize: 14.65, lineHeight: 20, color: '#172f27' },
  source: { fontFamily: 'InterMedium', fontSize: 12.5, lineHeight: 17, color: '#59645e' },
  price: {
    fontFamily: 'InterBold',
    fontSize: 15,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
    color: forest,
  },
  past: { fontFamily: 'InterMedium', color: faded },
  directions: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e6ede6',
  },
  badge: {
    fontFamily: 'InterBold',
    color: 'white',
    fontSize: 11.5,
    lineHeight: 17,
    letterSpacing: 1.15,
    textTransform: 'uppercase',
  },
  banner: {
    minHeight: 144,
    justifyContent: 'center',
    borderRadius: 22,
    paddingVertical: 16,
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  title: {
    fontSize: 18,
    fontFamily: 'InterSemibold',
    color: 'white',
    marginTop: 8,
    lineHeight: 28,
  },
  clock: { fontFamily: bold, fontWeight: '700', color: 'white', marginBottom: 6 },
  remaining: { fontSize: 13.6, lineHeight: 20, color: 'white', fontFamily: 'InterMedium' },
  shadow: {
    textShadowColor: '#081e2377',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
})

export function Courtyard({
  prayer,
  label,
  name,
  time,
  remaining,
}: {
  prayer: PrayerKey
  label: string
  name: string
  time?: string | null
  remaining: string
}) {
  const { width } = useWindowDimensions()
  const [shade, left, top, edge] = scenes[prayer]
  const size = Math.min(40.8, Math.max(30.4, width * 0.09))
  const stop = Math.max(0.43, Math.min(0.55, 160 / (width * 0.9)))
  return (
    <View testID={'courtyard-' + prayer} style={[h.banner, { backgroundColor: shade }]}>
      <Image
        style={[StyleSheet.absoluteFill, { left: (edge + '%') as `${number}%` }]}
        source={art[prayer]}
        contentFit="cover"
        contentPosition={{ left, top }}
      />
      <LinearGradient
        colors={[shade, shade + 'CF', shade + '1A', shade + '00']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        locations={[edge / 100, stop, 0.72, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text style={[h.badge, h.shadow]}>{label}</Text>
      <Text style={[h.title, h.shadow]}>{name}</Text>
      {!!time && (
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[
            h.clock,
            h.shadow,
            { fontSize: size, letterSpacing: -0.035 * size, lineHeight: Math.round(size * 1.15) },
          ]}
        >
          {time}
        </Text>
      )}
      <Text style={[h.remaining, h.shadow]}>{remaining}</Text>
    </View>
  )
}
