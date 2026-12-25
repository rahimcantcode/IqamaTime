'use client'

import { useEffect, useRef, useState } from 'react'
import { MapPin, LocateFixed, X } from 'lucide-react'
import { locateDevice, locateZip, nearestMasjids } from '@/lib/nearby'
import { getPrivateSession, subscribeToPrivateAuth } from '@/lib/private-auth'
import type { MasjidWithPrayers } from '@/types'

interface Props {
  data: MasjidWithPrayers[]
  onSelect: (ids: string[]) => Promise<void>
  automatic: boolean
}

export default function Nearby({ data, onSelect, automatic }: Props) {
  const [zip, setZip] = useState('')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const request = useRef(0)
  const key = () => 'iqamatime:nearby-v1:' + (getPrivateSession()?.userId ?? 'guest')

  useEffect(() => {
    let profile = ''
    function sync() {
      const current = key()
      if (current === profile) return
      profile = current
      request.current++
      setMessage('')
      setBusy(false)
      setZip('')
      try {
        const ready = getPrivateSession() || localStorage.getItem('iqamatime:first-visit-guide-complete') === 'true'
        const offer = Boolean(ready && automatic && !localStorage.getItem(current))
        setOpen(offer)
        if (offer) localStorage.setItem(current, 'seen')
      } catch { setOpen(false) }
    }
    function afterGuide() { profile = ''; sync() }
    window.addEventListener('iqamatime:guide-complete', afterGuide)
    const timer = window.setTimeout(sync, 0)
    const unsubscribe = subscribeToPrivateAuth(sync)
    const cancel = () => { request.current++ }
    return () => {
      cancel()
      window.removeEventListener('iqamatime:guide-complete', afterGuide)
      window.clearTimeout(timer)
      unsubscribe()
    }
  }, [automatic])

  function dismiss() {
    request.current++
    try { localStorage.setItem(key(), 'seen') } catch {}
    setOpen(false)
    setBusy(false)
    setZip('')
  }

  async function find(device: boolean) {
    const ticket = ++request.current
    setBusy(true)
    setMessage('')
    try {
      const point = await (device ? locateDevice() : locateZip(zip.trim()))
      if (ticket !== request.current) return
      const ids = nearestMasjids(data, point)
      await onSelect(ids)
      if (ticket !== request.current) return
      dismiss()
      setMessage('Showing ' + ids.length + ' nearby masjids with current times.')
    } catch (error) {
      if (ticket === request.current) setMessage(error instanceof Error ? error.message : 'Try again.')
    } finally { if (ticket === request.current) setBusy(false) }
  }

  if (!open) return <div className="text-center">
    <button className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#38593f]"
      onClick={() => { setMessage(''); setOpen(true) }}><MapPin size={16}/> Nearby masjids</button>
    {message && <p className="mb-2 text-xs" role="status">{message}</p>}
  </div>

  return <section className="mx-5 mb-3 rounded-3xl border border-[#d6e4d5] bg-[#f4f8f2] p-4 text-[#22352a]" aria-label="Find nearby masjids">
    <div className="flex items-center justify-between">
      <h2 className="font-semibold">Find 10 nearby masjids</h2>
      <button disabled={busy} aria-label="Keep my current masjids" className="p-2" onClick={() => { setMessage(''); dismiss() }}><X size={18}/></button>
    </div>
    <p className="mb-3 text-sm">Use your ZIP or location to replace your list with the 10 closest DFW masjids that have today’s times.</p>
    <form onSubmit={e => { e.preventDefault(); void find(false) }} className="flex gap-2">
      <input aria-label="ZIP code" inputMode="numeric" autoComplete="postal-code" maxLength={5} pattern="[0-9]{5}"
        className="min-w-0 flex-1 rounded-xl border border-[#cbd7ca] bg-white px-3 text-base" placeholder="ZIP code"
        required value={zip} onChange={e => setZip(e.target.value)} disabled={busy}/>
      <button disabled={busy} className="min-h-11 rounded-xl bg-[#38593f] px-4 font-semibold text-white">Use ZIP</button>
    </form>
    <button onClick={() => void find(true)} disabled={busy} className="flex min-h-11 items-center gap-2 text-sm font-semibold"><LocateFixed size={16}/> Use my location</button>
    <p className="text-xs text-[#506355]">ZIP lookup uses Zippopotam.us. Device location stays here. Only the masjid selection is saved.</p>
    <p role="status" className="mt-1 text-sm font-medium">{busy ? 'Finding nearby masjids…' : message}</p>
  </section>
}
