'use client'

import { useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronRight, Compass, LocateFixed, X } from 'lucide-react'
import { locateDevice } from '@/lib/nearby'
import { compassHeading, dallasBearing, directionLabel, qiblaBearing, turnAngle } from '@/lib/qibla'

type CompassAccess = 'granted' | 'denied' | 'unavailable'

async function requestCompass(): Promise<CompassAccess> {
  const orientation = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
    requestPermission?: (absolute: boolean) => Promise<string>
  }
  if (!orientation) return 'unavailable'
  try {
    if (orientation.requestPermission && await orientation.requestPermission(true) !== 'granted') {
      return 'denied'
    }
    return 'granted'
  } catch {
    return 'unavailable'
  }
}

export default function Qibla() {
  const [access, setAccess] = useState<Promise<CompassAccess> | null>(null)

  // iOS requires the permission request to run inside the opening tap, before any awaits.
  return <Dialog.Root open={access !== null} onOpenChange={open => setAccess(open ? requestCompass() : null)}>
    <div className="mt-2 flex items-center justify-center gap-3">
      <span aria-hidden="true" className="h-px w-14 bg-linear-to-r from-transparent to-[#b28c50]/50" />
      <Dialog.Trigger className="pressable inline-flex min-h-11 items-center gap-2 rounded-full border border-[#d9cfb9] bg-[var(--paper)] px-4 text-[var(--forest)] active:bg-[var(--sage)]">
        <Compass aria-hidden="true" size={18} color="#91692e" />
        <span className="text-sm font-semibold">Find Qibla</span>
        <ChevronRight aria-hidden="true" size={14} />
      </Dialog.Trigger>
      <span aria-hidden="true" className="h-px w-14 bg-linear-to-l from-transparent to-[#b28c50]/50" />
    </div>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm" />
      <Dialog.Content className="fixed inset-x-0 bottom-0 z-[51] mx-auto max-h-[94dvh] max-w-md overflow-y-auto rounded-t-[2rem] bg-[var(--paper)] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center text-[var(--forest)]">
        <div className="flex items-center justify-between">
          <Dialog.Title className="heading">Qibla direction</Dialog.Title>
          <Dialog.Close aria-label="Close Qibla" className="round-btn"><X size={18} /></Dialog.Close>
        </div>
        {access && <Finder access={access} />}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}

function Finder({ access }: { access: Promise<CompassAccess> }) {
  const [bearing, setBearing] = useState<number | null>(null)
  const [location, setLocation] = useState<'idle' | 'busy' | 'failed'>('idle')
  const [mode, setMode] = useState<CompassAccess | 'requesting' | 'waiting'>('requesting')
  const [heading, setHeading] = useState<number | null>(null)
  const angle = bearing ?? dallasBearing
  const live = heading !== null
  const turn = turnAngle(angle, heading ?? 0)

  async function locate() {
    setLocation('busy')
    try {
      const result = qiblaBearing(await locateDevice())
      if (result === null) throw Error('No bearing')
      setBearing(result)
      setLocation('idle')
    } catch {
      setLocation('failed')
    }
  }

  useEffect(() => {
    let closed = false
    let timer: number
    function noReading() {
      setHeading(null)
      setMode('waiting')
    }
    function read(event: DeviceOrientationEvent) {
      const next = compassHeading(event, window.screen.orientation?.angle ?? window.orientation ?? 0)
      if (next === null) return
      window.clearTimeout(timer)
      timer = window.setTimeout(noReading, 6000)
      setMode('granted')
      setHeading(Math.round(next) % 360)
    }

    void access.then(result => {
      if (closed) return
      setMode(result)
      if (result !== 'granted') return
      // Keep listening during calibration so a late reading can restore the live dial.
      timer = window.setTimeout(noReading, 6000)
      window.addEventListener('deviceorientation', read)
      window.addEventListener('deviceorientationabsolute', read)
    })
    return () => {
      closed = true
      window.clearTimeout(timer)
      window.removeEventListener('deviceorientation', read)
      window.removeEventListener('deviceorientationabsolute', read)
    }
  }, [access])

  const guidance = live
    ? Math.abs(turn) <= 4 ? 'Facing Qibla' : 'Turn ' + (turn > 0 ? 'right ' : 'left ') + Math.round(Math.abs(turn)) + '°'
    : mode === 'requesting' ? 'Allow motion access'
    : mode === 'granted' ? 'Hold your phone flat…' : 'Align N with true north'
  return <>
    <Dialog.Description className="muted mt-1">
      {bearing === null ? 'From Dallas, TX' : 'From your location'} · {directionLabel(angle)}
    </Dialog.Description>
    <Dial bearing={angle} heading={live ? heading : 0} />
    <p className="heading">{guidance}</p>
    <p className="muted mt-1">
      {mode === 'requesting' ? 'Choose Allow when prompted to use the live compass.'
        : live ? 'Keep your phone flat. Compass readings are approximate.'
        : 'The gold arrow points toward the Kaaba.'}
    </p>
    <div role="status" className="mt-2 text-sm text-[#854714]">
      {location === 'failed' && <p>Location unavailable. {bearing === null ? 'Showing Dallas.' : 'Keeping your last bearing.'}</p>}
      {mode === 'denied' && <p>Compass access is off. Use the north-up dial.</p>}
      {mode === 'unavailable' && <p>Compass unavailable. Use the north-up dial.</p>}
      {mode === 'waiting' && <p>Waiting for a reliable reading. Hold your phone flat.</p>}
    </div>
    <button type="button" className="action primary mt-4 w-full" disabled={location === 'busy'} onClick={locate}>
      <LocateFixed size={17} aria-hidden="true" />
      {location === 'busy' ? 'Locating…' : bearing === null ? 'Use my location' : 'Update my location'}
    </button>
    <p className="mt-3 text-xs text-[var(--text-muted)]">Your location stays on this device.</p>
  </>
}

function Dial({ bearing, heading }: { bearing: number, heading: number }) {
  return <svg aria-hidden="true" viewBox="-120 -120 240 240" className="mx-auto my-2 w-[min(68vw,34dvh,17rem)]">
    <circle r="115" fill="#f7f5ea" stroke="#d8c49d" />
    <circle r="110" fill="none" stroke="#e1d7c1" />
    <g transform={'rotate(' + -heading + ')'}>
      {Array.from({length:72}, (_,i) =>
        <path key={i} transform={'rotate(' + i * 5 + ')'} d={i%3 ? 'M0 -106v3' : 'M0 -106v8'}
          stroke={i%3 ? '#b3b5a2' : '#876530'} strokeWidth={i%3 ? 1 : 1.6} />)}
      {['N','E','S','W'].map((letter,i) =>
        <g key={letter} transform={'rotate(' + i*90 + ') translate(0 -86) rotate(' + (heading - i*90) + ')'}>
          <text y="5" textAnchor="middle" fontSize="14" fontWeight="600" fill={i ? '#39534a' : '#92601d'}>{letter}</text>
        </g>)}
      <circle r="70" fill="#e4ece1" stroke="#c0d0bf" />
      {[0,45,90,135,180,225,270,315].map(a =>
        <path key={a} d="M-21 -21 0 -68 21 -21" transform={'rotate(' + a + ')'} fill="#f4f6ec" stroke="#c0d0bf" />)}
      <g transform={'rotate(' + bearing + ')'}>
        <path d="M0 64 -8 15H8Z" fill="#59776b" />
        <path d="M0 -74 -15 -19 0 -25 15 -19Z" fill="#9a671d" />
        <path d="M0 -74 0 -25 15 -19Z" fill="#d6a247" />
      </g>
    </g>
    <circle r="26" fill="#143e34" stroke="#c89e54" strokeWidth="2" />
    <path d="M-12 -8 0 -13 12 -8V9L0 14 -12 9Z" fill="#fffcf0" />
    <path d="M0 -3 12 -8V9L0 14Z" fill="#d9d8c4" />
    <path d="M-12 -5 0 0 12 -5V-2L0 3 -12 -2Z" fill="#96702e" />
  </svg>
}
