import { createContext, useContext, useEffect, useState, useRef, type ReactNode } from 'react'
import { AccessibilityInfo, Animated } from 'react-native'

const ReducedMotion = createContext(true)
export const useReducedMotion = () => useContext(ReducedMotion)

export function MotionProvider({ children }: { children: ReactNode }) {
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
  return <ReducedMotion.Provider value={reduced}>{children}</ReducedMotion.Provider>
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
    : undefined
  return (
    <Animated.View
      style={{
        gap: 14,
        opacity: slide
          ? progress
          : progress.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }),
        transform,
      }}
    >
      {children}
    </Animated.View>
  )
}
