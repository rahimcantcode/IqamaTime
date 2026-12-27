'use client'

import { useEffect, useMemo, useState } from 'react'
import { useHydrated } from '@/hooks/useHydrated'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronLeft, Share, Check, MapPin } from 'lucide-react'
import { getPrivateSession, subscribeToPrivateAuth } from '@/lib/private-auth'

let dismissedThisVisit = false
const ONBOARDING_KEY = 'iqamatime:first-visit-guide-complete'

const steps = [
  { title: 'Welcome to IqamaTime', art: 'welcome',
    description: 'Compare iqama times across Dallas and Fort Worth, then choose a masjid for your next prayer.' },
  { title: 'Keep it on your Home Screen', art: 'install',
    description: 'In Safari, tap Share, choose Add to Home Screen, then tap Add.' },
  { title: 'Find your next prayer', art: 'discover',
    description: 'Search by city or explore the map. Use Nearby to choose the closest masjids by ZIP or location.' },
  { title: 'Make it your own', art: 'doorway',
    description: 'Create a private profile to track prayers and save preferences. You can always check times and read dhikr without signing in.' },
]

export default function FirstVisitGuide({manualOnly = false}: {manualOnly?: boolean}) {
  const mounted = useHydrated()
  const [open, setOpen] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [touchStart, setTouchStart] = useState<number | null>(null)

  useEffect(() => {
    if (!mounted || manualOnly) return

    const evaluate = () => {
      let alreadySeen = dismissedThisVisit
      try { alreadySeen ||= localStorage.getItem(ONBOARDING_KEY) === 'true' }
      catch { /* Storage may be blocked. Keep dismissal in memory. */ }
      const loggedIn = !!getPrivateSession()
      setOpen(!alreadySeen && !loggedIn)
    }

    const timer = window.setTimeout(evaluate, 0)
    const unsubscribe = subscribeToPrivateAuth(evaluate)
    return () => { window.clearTimeout(timer); unsubscribe() }
  }, [mounted, manualOnly])

  useEffect(() => {
    const handler = () => {
      setStepIndex(0)
      setOpen(true)
    }
    window.addEventListener('iqamatime:open-guide', handler)
    return () => window.removeEventListener('iqamatime:open-guide', handler)
  }, [])

  const current = steps[stepIndex]
  const isLast = stepIndex === steps.length - 1

  const progress = useMemo(() => ((stepIndex + 1) / steps.length) * 100, [stepIndex])

  if (!mounted || !open) return null

  const finish = () => {
    dismissedThisVisit = true
    try { localStorage.setItem(ONBOARDING_KEY, 'true') }
    catch { /* Full storage must never trap the visitor in the guide. */ }
    setOpen(false)
    window.dispatchEvent(new Event('iqamatime:guide-complete'))
  }

  const goNext = () => {
    if (isLast) return finish()
    setStepIndex(i => Math.min(i + 1, steps.length - 1))
  }

  const goBack = () => {
    setStepIndex(i => Math.max(i - 1, 0))
  }

  const handleTouchEnd = (clientX: number) => {
    if (touchStart === null) return
    const delta = clientX - touchStart
    setTouchStart(null)

    if (delta < -45) goNext()
    if (delta > 45) goBack()
  }

  return <Dialog.Root open={open} onOpenChange={value => { if (!value) finish() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[9997] bg-black/35"/>
      <Dialog.Content className="guide"
        onTouchStart={e => setTouchStart(e.touches.length === 1 ? e.touches[0].clientX : null)}
        onTouchEnd={e => handleTouchEnd(e.changedTouches[0]?.clientX ?? 0)}>
        <header className="flex items-center justify-between">
          <strong className="brand">IqamaTime</strong>
          <Dialog.Close className="min-h-11 px-2 font-semibold">Skip</Dialog.Close>
        </header>
        <div className="mt-3 h-1 shrink-0 overflow-hidden rounded-full bg-stone-200">
          <div className="h-full bg-[var(--forest)]" style={{width: progress + '%'}}/>
        </div>
        <div className={'guide-art ' + current.art} aria-hidden>
          {stepIndex === 1 && <Share size={38}/>}
          {stepIndex === 2 && <MapPin size={38}/>}
        </div>
        {stepIndex === 0 && <p className="text-xs text-[var(--text-secondary)]">Islamic Center of Irving · <a className="underline" href="https://commons.wikimedia.org/wiki/File:ICI_pic.jpg" target="_blank" rel="noopener">ICI</a> · <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a> · Cropped</p>}
        <div aria-live="polite" className="mt-5 mb-auto">
          <Dialog.Title className="heading">{current.title}</Dialog.Title>
          <Dialog.Description className="mt-3 leading-relaxed text-[var(--text-secondary)]">{current.description}</Dialog.Description>
        </div>
        <footer className="mt-7 flex items-center gap-3">
          {stepIndex > 0 && <button aria-label="Back" className="round-btn" onClick={goBack}><ChevronLeft/></button>}
          <span className="muted">{stepIndex+1} of {steps.length}</span>
          <button className="action primary ml-auto w-1/2" onClick={goNext}>
            {isLast ? <>Get started <Check size={16}/></> : 'Continue'}
          </button>
        </footer>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
