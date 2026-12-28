import { useLayoutEffect, useRef, type TouchEvent, type MouseEvent } from 'react'
import { adjacentPrayer, dragOffset, PrayerSwipe, type Step } from '@/lib/prayer-swipe'

function layers(root: HTMLElement) {
  return root.querySelectorAll<HTMLElement>('[data-prayer-motion]')
}

function settle(root: HTMLElement, step: Step | 0) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  for (const layer of layers(root)) {
    const transform = step ? `translateX(${step * 56}px)` : layer.style.transform
    const opacity = step ? '0.5' : layer.style.opacity
    layer.style.removeProperty('transform')
    layer.style.removeProperty('opacity')
    if (transform && !reduced) {
      layer.animate([{ transform, opacity }, { transform: 'translateX(0)', opacity: '1' }],
        { duration: 225, easing: 'cubic-bezier(.22, .8, .35, 1)' })
    }
  }
}

export function usePrayerSwipe(index: number, select: (index: number) => void) {
  const ref = useRef<HTMLDivElement>(null)
  const gesture = useRef<PrayerSwipe | null>(null)
  const direction = useRef<Step | 0>(0)
  const blockClick = useRef(false)

  useLayoutEffect(() => {
    gesture.current = null
    if (ref.current) settle(ref.current, direction.current)
    direction.current = 0
  }, [index])

  function cancel() {
    if (gesture.current && ref.current) settle(ref.current, 0)
    gesture.current = null
  }

  return {
    ref,
    onTouchStart(e: TouchEvent) {
      blockClick.current = false
      if (e.touches.length !== 1) return cancel()
      // Ignore dialogs rendered through portals and the independent quick links.
      if (!(e.target instanceof Element) || !e.currentTarget.contains(e.target) ||
        !e.target.closest('[data-prayer-swipe]')) return
      gesture.current = new PrayerSwipe(e.touches[0])
    },
    onTouchMove(e: TouchEvent) {
      if (e.touches.length !== 1) return cancel()
      const dx = gesture.current?.offset(e.touches[0])
      if (dx == null) return
      blockClick.current = true
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const x = dragOffset(dx)
      for (const layer of layers(e.currentTarget as HTMLElement)) {
        layer.getAnimations().forEach(a => a.cancel())
        layer.style.transform = `translateX(${x}px)`
        layer.style.opacity = String(1 - Math.abs(x) / 112)
      }
    },
    onTouchCancel: cancel,
    onTouchEnd(e: TouchEvent) {
      if (!gesture.current || e.touches.length || !e.changedTouches[0]) return cancel()
      const step = gesture.current.finish(e.changedTouches[0])
      if (!step) return cancel()
      gesture.current = null
      blockClick.current = true
      direction.current = step
      select(adjacentPrayer(index, step))
    },
    onClickCapture(e: MouseEvent) {
      if (blockClick.current && e.detail && e.currentTarget.contains(e.target as Node)) {
        e.preventDefault()
        e.stopPropagation()
      }
      blockClick.current = false
    },
  }
}
