import { previousDate } from './dallas-date'

// Limit history to one bounded request, including the editable week.
export function historyStart(monday: string) {
  return new Date(Date.parse(monday+'T12:00:00Z')-84*86400000).toISOString().slice(0,10)
}

// A day counts once if it has any masjid prayer. Today stays open until midnight.
export function prayerStreak(today: string, first: string, prior: string[],
  week: Record<string, Record<string, boolean>>) {
  const logged=new Set(prior)
  for(const [date, prayers] of Object.entries(week)){
    if(Object.values(prayers).some(Boolean)) logged.add(date)
    else logged.delete(date)
  }
  let cursor=logged.has(today)?today:previousDate(today)
  let count=0
  while(cursor>=first && logged.has(cursor)){
    count++
    cursor=previousDate(cursor)
  }
  return cursor<first ? count+'+' : String(count)
}
