// Restrict the delayed pass to temporary loading errors. Never make a second
// request in response to an access denial, rate limit or a rejected timetable.
export function transientSourceFailure(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  if (/\b(?:401|403|429)\b|access denied|forbidden|rate limit|certificate|wrong year|disagrees|implausible/i.test(message)) return false
  return /timeout|timed out|ETIMEDOUT|ECONNRESET|ERR_CONNECTION_RESET|EAI_AGAIN|widget did not load|\b50[234]\b|EPROTO.*tlsv1 alert internal error/i.test(message)
}

export type RefreshResult = {
  name: string
  status: 'failed' | 'success'
  retryKey?: string
}

export function retrySelection(results: RefreshResult[]) {
  return [...new Set(results.flatMap(r => r.status==='failed' && r.retryKey ? [r.retryKey] : []))]
}
