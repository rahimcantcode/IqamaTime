import { dallasDate } from '../lib/dallas-date'
import { missingRefresh } from './missing-refresh'
import type { MasjidWithPrayers } from '../types'

// Never accept a provider list from a request. A complete, unambiguous roster
// and a successful origin read are required even when the whole day was missed.
export async function recoverSchedules(
  read: (date:string)=>Promise<MasjidWithPrayers[]>,
  repair: (keys:string[])=>Promise<void>,
  clock: ()=>Date = ()=>new Date()
) {
  const date = dallasDate(clock())
  async function gaps() {
    const rows = await read(date)
    const now = clock()
    if (dallasDate(now)!==date) throw Error('Calendar changed during recovery')
    return missingRefresh(rows.filter(r=>!r.friday_only),rows.filter(r=>r.friday_only),date,now)
  }
  const keys = await gaps()
  if (!keys.length) return {ok:true, requested:0, remaining:0}
  await repair(keys)
  const remaining = (await gaps()).length
  return {ok:remaining===0,requested:keys.length,remaining}
}
