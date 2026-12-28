import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  Platform,
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { useReducedMotion } from './Motion'
import { pageSlots, settledSlot, isPageTrack } from './paging'

type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>

export function PageStrip({
  index,
  count,
  loop = false,
  onChange,
  children,
}: {
  index: number
  count: number
  loop?: boolean
  onChange: (index: number) => void
  children: (index: number, active: boolean) => ReactNode
}) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const reduced = useReducedMotion()
  const [width, measure] = useState(0)
  const slots = pageSlots(count, loop)
  const slot = index + Number(loop)
  const position = useRef({ slot, width: 0 })
  const pending = useRef<number | null>(null)
  const initial = useRef(slot)
  const dragging = useRef(false)
  const laidOut = useRef(0)

  useLayoutEffect(() => {
    if (!width) return
    const last = position.current
    if (last.width === width && last.slot === slot) return
    const animated = !reduced && last.width === width && Math.abs(last.slot - slot) === 1
    position.current = { slot, width }
    dragging.current = false
    pending.current = animated ? slot : null
    scroll.current?.scrollTo({ x: slot * width, animated })
  }, [slot, width, reduced])

  function settle({ nativeEvent: event }: ScrollEvent) {
    // A vertical list also sends scroll events with x = 0. Treating one as
    // horizontal would select the Isha mirror on launch or after a refresh.
    if (!isPageTrack(event.contentSize.width, width, slots.length)) return
    if (Platform.OS !== 'web' && !dragging.current) return
    const at = settledSlot(event.contentOffset.x, width, slots.length)
    if (at === null || (pending.current !== null && pending.current !== at)) return
    dragging.current = false
    pending.current = null
    const page = slots[at]
    const canonical = page + Number(loop)
    position.current = { slot: canonical, width }
    if (canonical !== at) scroll.current?.scrollTo({ x: canonical * width, animated: false })
    if (page !== index) onChange(page)
  }

  return (
    <View
      style={{ flex: 1 }}
      onLayout={(e) => {
        if (e.nativeEvent.layout.width > 0) measure(e.nativeEvent.layout.width)
      }}
    >
      {width > 0 && (
        <ScrollView
          ref={scroll}
          horizontal
          pagingEnabled
          directionalLockEnabled
          alwaysBounceVertical={false}
          showsHorizontalScrollIndicator={false}
          scrollsToTop={false}
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          contentOffset={{ x: initial.current * width, y: 0 }}
          onContentSizeChange={(contentWidth) => {
            if (laidOut.current === width || !isPageTrack(contentWidth, width, slots.length)) return
            laidOut.current = width
            if (!dragging.current) scroll.current?.scrollTo({ x: slot * width, animated: false })
          }}
          onScrollBeginDrag={(e) => {
            if (!isPageTrack(e.nativeEvent.contentSize.width, width, slots.length)) return
            dragging.current = true
            pending.current = null
          }}
          onScrollEndDrag={(e) => {
            const { targetContentOffset, contentOffset } = e.nativeEvent
            if (targetContentOffset && Math.abs(targetContentOffset.x - contentOffset.x) < 0.5)
              settle(e)
          }}
          onMomentumScrollEnd={settle}
          onScroll={Platform.OS === 'web' ? settle : undefined}
        >
          {slots.map((page, i) => (
            <View
              key={i}
              style={{ width }}
              accessibilityElementsHidden={i !== slot}
              importantForAccessibility={i !== slot ? 'no-hide-descendants' : 'auto'}
              aria-hidden={i !== slot}
            >
              {children(page, i === slot)}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  )
}
