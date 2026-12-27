import type { ComponentProps, ReactNode } from 'react'
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import Icon from '@expo/vector-icons/Feather'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'

export { Icon }
export const art = {
  window: require('../../public/art/window.webp'),
  star: require('../../public/art/star.webp'),
  lattice: require('../../public/art/lattice.webp'),
  rosette: require('../../public/art/rosette.webp'),
  irving: require('../../public/art/irving.jpg'),
  arch: require('../../public/art/arch.webp'),
  fajr: require('../../public/art/fajr.webp'),
  dhuhr: require('../../public/art/dhuhr.webp'),
  asr: require('../../public/art/asr.webp'),
  maghrib: require('../../public/art/maghrib.webp'),
  isha: require('../../public/art/isha.webp'),
  jummah: require('../../public/art/courtyard.webp'),
  garden: require('../../public/art/garden.webp'),
  door: require('../../public/art/door.webp'),
  morning: require('../../public/art/morning.webp'),
  evening: require('../../public/art/evening.webp'),
}
export const forest = '#153F35',
  muted = '#566961',
  paper = '#F8F6EF',
  sage = '#E2EDE4',
  line = '#E1E6DF',
  gold = '#946127'
export function MasjidPattern() {
  return (
    <Image
      testID="masjid-pattern"
      accessible={false}
      pointerEvents="none"
      source={art.lattice}
      style={[StyleSheet.absoluteFill, { opacity: 0.075 }]}
      contentFit="cover"
    />
  )
}
export const serif = Platform.select({ ios: 'Georgia', default: 'Georgia, serif' })
export const s = StyleSheet.create({
  flex: { flex: 1 },
  bg: { flex: 1, backgroundColor: paper },
  body: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 38,
    gap: 14,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9 },
  title: { fontSize: 32, fontFamily: serif, fontWeight: '600', color: forest, letterSpacing: -1 },
  heading: {
    fontSize: 23,
    fontFamily: serif,
    fontWeight: '600',
    color: forest,
    letterSpacing: -0.45,
  },
  name: { fontSize: 16, fontWeight: '600', color: forest, lineHeight: 21 },
  text: { fontSize: 15, color: forest, lineHeight: 22 },
  note: { fontSize: 13, color: muted, lineHeight: 19 },
  over: {
    fontSize: 11,
    color: gold,
    fontWeight: '700',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: '#fff',
    borderColor: line,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  panel: {
    backgroundColor: '#fff',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: line,
  },
  item: {
    paddingHorizontal: 15,
    paddingVertical: 15,
    borderBottomColor: line,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  button: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    flexDirection: 'row',
    borderRadius: 28,
    backgroundColor: sage,
  },
  label: { fontWeight: '600', fontSize: 14, color: forest },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: line,
    borderRadius: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: forest,
    fontSize: 16,
    minHeight: 46,
  },
  hero: {
    minHeight: 168,
    padding: 20,
    overflow: 'hidden',
    borderRadius: 24,
    backgroundColor: forest,
    justifyContent: 'center',
    gap: 5,
  },
  white: { color: 'white' },
  dim: { color: '#64716D' },
  price: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'], color: forest },
  circle: {
    height: 42,
    width: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: sage,
    borderRadius: 21,
  },
  center: { textAlign: 'center' },
  gap: { gap: 12 },
  warn: { backgroundColor: '#FFF2D8', borderRadius: 14, padding: 12 },
})
export function openURL(url: string) {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:' || u.username || u.password) throw Error()
    void Linking.openURL(u.href).catch(() => Alert.alert('Could not open this link.'))
  } catch {
    Alert.alert('An HTTPS link is required.')
  }
}
type SymbolName = ComponentProps<typeof Icon>['name']
export function Button({
  label,
  icon,
  onPress,
  strong = false,
  disabled = false,
}: {
  label: string
  icon?: SymbolName
  onPress: () => void
  strong?: boolean
  disabled?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        strong && { backgroundColor: forest },
        { opacity: disabled ? 0.45 : pressed ? 0.65 : 1 },
      ]}
    >
      {icon && <Icon name={icon} size={16} color={strong ? 'white' : forest} />}
      <Text style={[s.label, strong && s.white, { flexShrink: 1 }]}>{label}</Text>
    </Pressable>
  )
}
export function Hero({ source, children }: { source: number; children: ReactNode }) {
  return (
    <View style={s.hero}>
      <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient
        colors={['rgba(8,34,27,0.92)', 'rgba(9,35,29,0.72)', 'rgba(9,35,29,0.04)']}
        locations={[0, 0.43, 1]}
        start={{ x: 0, y: 0.6 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  )
}
export function Search({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (q: string) => void
  label: string
}) {
  return (
    <View style={[s.input, s.row, { paddingVertical: 0 }]}>
      <Icon name="search" color={muted} size={17} />
      <TextInput
        style={[s.flex, s.text, { minHeight: 44 }]}
        value={value}
        onChangeText={onChange}
        placeholder={label}
        accessibilityLabel={label}
        placeholderTextColor={muted}
        clearButtonMode="while-editing"
        autoCorrect={false}
      />
    </View>
  )
}
export const dateLabel = (d: Date) =>
  d.toLocaleDateString('en-US', {
    timeZone: 'America/Chicago',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
export const stamp = (d: Date) =>
  d.toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' })
