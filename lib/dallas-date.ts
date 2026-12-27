export function dallasDate(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)
}

export function previousDate(date: string): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) - 86400000).toISOString().slice(0, 10)
}

export function dallasMinutes(now = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
  }).formatToParts(now)
  return Number(parts.find(p => p.type === 'hour')?.value) * 60 + Number(parts.find(p => p.type === 'minute')?.value)
}

export function dallasTimeToDate(hour: number, minute: number, now = new Date()): Date {
  const wall = Date.parse(`${dallasDate(now)}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00Z`)
  let target = wall
  // Re-evaluate the offset at the target instant to handle DST transition days.
  for (let i = 0; i < 3; i++) {
    const offset = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago', timeZoneName: 'longOffset',
    }).formatToParts(new Date(target)).find(p => p.type === 'timeZoneName')?.value
    const match = offset?.match(/GMT([+-])(\d{2}):(\d{2})/)
    if (!match) throw new Error('Dallas timezone offset unavailable')
    const minutes = (Number(match[2]) * 60 + Number(match[3])) * (match[1] === '-' ? -1 : 1)
    target = wall - minutes * 60000
  }
  return new Date(target)
}

// Scrape start times in Dallas wall-clock minutes. Allow one hour for each run.
// Compute the UTC threshold once per request, including on DST weekends.
export function refreshCutoff(now: Date): Date {
  const weekday = new Date(dallasDate(now)+'T12:00:00Z').getUTCDay()
  const runs = [12, 192]
  if (weekday === 4) runs.push(1155)
  if (weekday === 5) runs.push(460, 610)
  const minute = dallasMinutes(now)
  const due = runs.filter(m => m + 60 <= minute).at(-1) ?? 0
  return dallasTimeToDate(Math.floor(due/60), due%60, now)
}

export function freshObservation(stamp: unknown, cutoff: Date, now: Date): boolean {
  if (typeof stamp !== 'string' || !/^\d{4}-\d\d-\d\dT/.test(stamp)) return false
  const observed = Date.parse(stamp)
  return observed >= +cutoff && observed <= +now + 60000 &&
    dallasDate(new Date(observed)) === dallasDate(now)
}
