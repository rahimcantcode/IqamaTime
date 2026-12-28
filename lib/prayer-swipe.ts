export type Step = -1 | 1
type Point = { pageX: number; pageY: number }

// Lock the first deliberate movement. Scrolling down a long list and then
// drifting sideways must never select a different prayer.
export class PrayerSwipe {
  private axis: 'pending' | 'horizontal' | 'vertical' = 'pending'
  private x: number
  private y: number
  private started: number

  constructor(point: Point, now = Date.now()) {
    this.x = point.pageX
    this.y = point.pageY
    this.started = now
  }

  offset(point: Point) {
    const dx = point.pageX - this.x
    const dy = point.pageY - this.y
    if (this.axis === 'pending' && Math.max(Math.abs(dx), Math.abs(dy)) >= 10) {
      this.axis = Math.abs(dx) > Math.abs(dy) * 1.6 ? 'horizontal' : 'vertical'
    }
    return this.axis === 'horizontal' ? dx : null
  }

  finish(point: Point, now = Date.now()): Step | 0 {
    const dx = this.offset(point)
    if (!dx || Math.abs(dx) <= Math.abs(point.pageY - this.y) * 1.25) return 0
    const distance = Math.abs(dx)
    const flick = distance >= 28 && distance >= (now - this.started) * 0.45
    return distance >= 56 || flick ? (dx < 0 ? 1 : -1) : 0
  }
}

// Give the drag some resistance so the schedule stays readable.
export const dragOffset = (dx: number) => 64 * Math.tanh(dx / 112)

export function adjacentPrayer(index: number, step: Step, friday = false) {
  // The native Friday sheet can show Dhuhr (1) separately from Jumu'ah (5).
  const slot = ((index === 5 ? 1 : index) + step + 5) % 5
  return friday && slot === 1 ? 5 : slot
}
