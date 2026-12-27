import { useEffect, useState, useRef, type ReactNode } from 'react'
import { AccessibilityInfo, Animated, type GestureResponderEvent } from 'react-native'

export function useReducedMotion() {
  const [reduced, set] = useState(true)
  useEffect(() => {
    let alive = true
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) set(v)
      })
      .catch(() => {})
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', set)
    return () => {
      alive = false
      sub.remove()
    }
  }, [])
  return reduced
}

export function Reveal({
  children,
  reduced,
  slide = false,
}: {
  children: ReactNode
  reduced: boolean
  slide?: boolean
}) {
  const progress = useRef(new Animated.Value(reduced ? 1 : 0)).current
  useEffect(() => {
    if (reduced) {
      progress.setValue(1)
      return
    }
    const a = Animated.timing(progress, {
      toValue: 1,
      duration: slide ? 180 : 160,
      useNativeDriver: true,
    })
    a.start()
    return () => a.stop()
  }, [progress, reduced, slide])
  const transform = slide
    ? [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }]
    : [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.992, 1] }) }]
  return (
    <Animated.View
      style={{
        gap: 14,
        opacity: slide
          ? progress
          : progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }),
        transform,
      }}
    >
      {children}
    </Animated.View>
  )
}

export function useSwipe(change: (step: number) => void, threshold = 65) {
  const start = useRef<number[] | null>(null)
  return {
    onTouchStart: ({ nativeEvent: e }: GestureResponderEvent) => {
      const touch = e.touches[0]
      start.current = e.touches.length === 1 ? [touch.pageX, touch.pageY] : null
    },
    onTouchCancel: () => {
      start.current = null
    },
    onTouchEnd: ({ nativeEvent: e }: GestureResponderEvent) => {
      const p = start.current
      start.current = null
      const t = e.changedTouches[0]
      if (!t || !p || e.touches.length) return
      const x = t.pageX - p[0]
      if (Math.abs(x) > threshold && Math.abs(x) > 2 * Math.abs(t.pageY - p[1]))
        change(x < 0 ? 1 : -1)
    },
  }
}
