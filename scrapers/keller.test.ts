import test from 'node:test'
import assert from 'node:assert/strict'
import { parseDFW } from './dfw-parser'

test('Keller waits for the right date and never borrows the next month',()=>{
  const header="Fajr Iqama 6:00 am Asr 4:00 pm Jumm'ah - Khutbah: 1:35PM & Jumm'ah - Iqamah: 2:05PM "
  const row='December 1, 2026 Tuesday 6:01 am 6:30 am 7:14 am 12:18 pm 1:45 pm 3:45 pm 4:00 pm 5:23 pm 5:31 pm 6:35 pm 7:30 pm'
  assert.throws(()=>parseDFW(0,header,'2026-12-01'),/no daily row/)
  assert.throws(()=>parseDFW(0,header+'November 30, 2026 Monday 6:00 am '+row,'2026-11-30'),/no daily row/)
  const result=parseDFW(0,header+row,'2026-12-01')
  assert.deepEqual([result.fajr,result.dhuhr,result.asr,result.maghrib,result.isha],['6:30 AM','1:45 PM','4:00 PM','5:31 PM','7:30 PM'])
})
