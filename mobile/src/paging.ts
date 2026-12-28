// In a loop the two outside pages mirror the last and first real pages.
// Jump from a mirror to its identical real page only after UIKit comes to rest.
export function pageSlots(count: number, loop: boolean) {
  const pages = Array.from({ length: count }, (_, i) => i)
  return loop ? [count - 1, ...pages, 0] : pages
}

export function settledSlot(x: number, width: number, count: number) {
  if (width <= 0 || !Number.isFinite(x)) return null
  const slot = Math.round(x / width)
  // An interrupted animation can emit a momentum end between pages.
  if (slot < 0 || slot >= count || Math.abs(x - slot * width) > 1) return null
  return slot
}

export function prayerPages(friday: boolean, selected: number) {
  // Dhuhr is available separately on Fridays until the user leaves that page.
  return [0, friday && selected !== 1 ? 5 : 1, 2, 3, 4]
}

export function isPageTrack(contentWidth: number, width: number, count: number) {
  return width > 0 && Math.abs(contentWidth - count * width) <= 1
}
