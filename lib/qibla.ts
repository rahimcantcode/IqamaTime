import type { Point } from './nearby'

const kaaba = { latitude: 21.4225, longitude: 39.8262 }
const rad = Math.PI / 180
const normalize = (angle: number) => ((angle % 360) + 360) % 360

// Initial great-circle bearing, clockwise from true north.
export function qiblaBearing({ latitude, longitude }: Point): number | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) >= 90 || Math.abs(longitude) > 180) return null
  const from = latitude * rad
  const to = kaaba.latitude * rad
  const delta = (kaaba.longitude - longitude) * rad
  const east = Math.sin(delta) * Math.cos(to)
  const north = Math.cos(from) * Math.sin(to) - Math.sin(from) * Math.cos(to) * Math.cos(delta)
  // At the destination or its antipode a unique direction cannot be determined.
  if (Math.hypot(east, north) < 1e-10) return null
  return normalize(Math.atan2(east, north) / rad)
}

export const dallasBearing = qiblaBearing({ latitude: 32.7767, longitude: -96.797 })!

export function directionLabel(bearing: number) {
  const compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return (Math.round(bearing * 10) % 3600 / 10) + '° ' + compass[Math.round(bearing / 45) % 8]
}

export function turnAngle(bearing: number, heading: number) {
  return normalize(bearing - heading + 180) - 180
}

type Orientation = Pick<DeviceOrientationEvent, 'absolute' | 'alpha'> & {
  webkitCompassHeading?: number
  webkitCompassAccuracy?: number
}

// Use only north-referenced readings. Ordinary relative alpha starts at an arbitrary angle.
export function compassHeading(event: Orientation, screenAngle: number): number | null {
  const { webkitCompassHeading: heading, webkitCompassAccuracy: accuracy, alpha } = event
  if (heading != null && Number.isFinite(heading) && heading >= 0 && heading <= 360) {
    if (accuracy != null && (accuracy < 0 || accuracy > 25)) return null
    return normalize(heading + screenAngle)
  }
  if (event.absolute && alpha != null && Number.isFinite(alpha)) return normalize(-alpha + screenAngle)
  return null
}
