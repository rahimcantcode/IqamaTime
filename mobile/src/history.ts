import { previousDate } from '../../lib/dallas-date'
import { prayerStreak } from '../../lib/prayer-streak'
export type History = Record<string, number>
export function days(today: string, n: number) {
  const result = [today]
  while (result.length < n) result.push(previousDate(result[result.length - 1]))
  return result
}
export function clean(input: unknown, today: string): History {
  if (!input || typeof input !== 'object') return {}
  const value = input as History
  return Object.fromEntries(
    days(today, 90)
      .filter((day) => Number.isInteger(value[day]) && value[day] > 0 && value[day] <= 31)
      .map((day) => [day, value[day]]),
  )
}
export function toggle(history: History, day: string, index: number, today: string) {
  if (!days(today, 7).includes(day) || index < 0 || index > 4 || !Number.isInteger(index))
    throw Error('Invalid check-in')
  return clean({ ...history, [day]: (history[day] ?? 0) ^ (1 << index) }, today)
}
export function streak(history: History, today: string) {
  return prayerStreak(today, days(today, 90)[89], Object.keys(clean(history, today)), {})
}
