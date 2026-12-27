import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compassHeading, dallasBearing, directionLabel, qiblaBearing, turnAngle } from './qibla'

test('Qibla follows the great circle from DFW and locations in other hemispheres', () => {
  assert.equal(directionLabel(dallasBearing), '43.5° NE')
  for (const [latitude, longitude, angle] of [
    [40.7128, -74.006, 58.48], [51.5074, -0.1278, 118.99], [-33.8688, 151.2093, 277.5],
    [36.75, 3.06, 105.41], [10, 39.8262, 0], [30, 39.8262, 180],
  ]) {
    const result = qiblaBearing({latitude, longitude})
    assert.ok(result !== null && Math.abs(result - angle) < 0.02)
  }
})

test('invalid coordinates and undefined directions do not produce a needle', () => {
  for (const [latitude, longitude] of [[NaN,1], [0,181], [90,1], [21.4225,39.8262], [-21.4225,-140.1738]]) {
    assert.equal(qiblaBearing({latitude, longitude}), null)
  }
})

test('compass uses absolute readings, accounts for rotation and rejects poor readings', () => {
  const relative = { absolute:false, alpha:75 }
  assert.equal(compassHeading(relative,0),null)
  assert.equal(compassHeading({absolute:true, alpha:null},0),null)
  assert.equal(compassHeading({absolute:true, alpha:315},0),45)
  assert.equal(compassHeading({...relative, webkitCompassHeading:0},0),0)
  assert.equal(compassHeading({...relative, webkitCompassHeading:350},90),80)
  for (const webkitCompassAccuracy of [-1,45]) {
    assert.equal(compassHeading({...relative,webkitCompassAccuracy,webkitCompassHeading:15},0),null)
  }
  assert.equal(turnAngle(5,355),10)
  assert.equal(turnAngle(355,5),-10)
})
