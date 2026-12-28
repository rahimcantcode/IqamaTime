import { Animated, View } from 'react-native'
import type { PrayerPagerProps } from './PrayerPager'
import { usePrayerSwipe } from './usePrayerSwipe'

// The Expo web preview uses DOM touch events. The iPhone bundle uses UIKit.
export function PrayerPager({ index, friday, select, children }: PrayerPagerProps) {
  const { handlers, motion } = usePrayerSwipe(index, friday, select)
  return (
    <View style={{ flex: 1, overflow: 'hidden' }} {...handlers}>
      <Animated.View style={[{ flex: 1 }, motion]}>{children(index, true)}</Animated.View>
    </View>
  )
}
