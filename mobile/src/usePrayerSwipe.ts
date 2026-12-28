import { useLayoutEffect, useRef } from 'react'
import { Animated, Easing, Platform, type GestureResponderEvent } from 'react-native'
import { adjacentPrayer, dragOffset, PrayerSwipe, type Step } from '../../lib/prayer-swipe'
import { useReducedMotion } from './Motion'

export function usePrayerSwipe(index: number, friday: boolean, select: (i: number) => void) {
  const reduced = useReducedMotion()
  const gesture = useRef<PrayerSwipe | null>(null)
  const direction = useRef<Step | 0>(0)
  const x = useRef(new Animated.Value(0)).current

  function settle() {
    Animated.timing(x, {
      toValue: 0,
      duration: 225,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start()
  }

  useLayoutEffect(() => {
    const step = direction.current
    direction.current = 0
    gesture.current = null
    x.setValue(reduced ? 0 : step * 56)
    if (step && !reduced) settle()
    return () => x.stopAnimation()
  }, [index, reduced, x])

  function cancel() {
    gesture.current = null
    if (!reduced) settle()
  }

  const handlers = {
    onTouchStart({ nativeEvent: e }: GestureResponderEvent) {
      if (e.touches.length !== 1) return cancel()
      gesture.current = new PrayerSwipe(e.touches[0])
    },
    // Take over from a pressed row only once the gesture is horizontal.
    onMoveShouldSetResponderCapture({ nativeEvent: e }: GestureResponderEvent) {
      return e.touches.length === 1 && gesture.current?.offset(e.touches[0]) != null
    },
    onTouchMove({ nativeEvent: e }: GestureResponderEvent) {
      if (e.touches.length !== 1) return cancel()
      const dx = gesture.current?.offset(e.touches[0])
      if (dx != null && !reduced) x.setValue(dragOffset(dx))
    },
    onTouchCancel: cancel,
    onResponderTerminate: cancel,
    onTouchEnd({ nativeEvent: e }: GestureResponderEvent) {
      const swipe = gesture.current
      gesture.current = null
      if (!swipe || e.touches.length || !e.changedTouches[0]) return
      const step = swipe.finish(e.changedTouches[0])
      if (!step) {
        if (swipe.offset(e.changedTouches[0]) != null) cancel()
        return
      }
      direction.current = step
      select(adjacentPrayer(index, step, friday))
    },
  }
  const motion = {
    transform: [{ translateX: x }],
    opacity: x.interpolate({ inputRange: [-64, 0, 64], outputRange: [0.42, 1, 0.42] }),
  }
  return { handlers, motion }
}
