import test from 'node:test'
import assert from 'node:assert/strict'
import { historyStart, prayerStreak } from './prayer-streak'

test('a masjid streak crosses Monday once and leaves today open',()=>{
  const start=historyStart('2026-12-28')
  const earlier=['2026-12-27','2026-12-27','2026-12-26','2026-12-24']
  assert.equal(prayerStreak('2026-12-28',start,earlier,{}),'2')
  const week={'2026-12-28':{Fajr:true,Dhuhr:true},'2026-12-31':{Fajr:true}}
  assert.equal(prayerStreak('2026-12-28',start,earlier,week),'3')
  assert.equal(prayerStreak('2026-12-30',start,earlier,week),'0')
  assert.equal(prayerStreak('2026-12-28',start,[],{}),'0')
})
test('streak respects edits, daylight savings and bounded history',()=>{
  assert.equal(historyStart('2026-12-28'),'2026-10-05')
  assert.equal(prayerStreak('2026-03-09','2026-03-08',['2026-03-08'],{'2026-03-09':{Asr:true}}),'2+')
  assert.equal(prayerStreak('2026-03-09','2026-03-08',['2026-03-08'],{'2026-03-08':{Asr:false}}),'0')
})
