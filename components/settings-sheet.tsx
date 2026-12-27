'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { X, CheckCircle2, Circle } from 'lucide-react'
import { Masjid } from '@/types'
import { useState } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  masjids: Masjid[]
  selected: string[]
  choose: (ids: string[]) => Promise<void>
}

export default function SettingsSheet({ open, onClose, masjids, selected, choose }: Props) {
  const [query, setQuery] = useState('')
  const matches = masjids.filter(m => (m.name + ' ' + m.city).toLowerCase().includes(query.toLowerCase().trim()))
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function save(ids: string[]) {
    if (pending) return
    setError('')
    setPending(true)
    try { await choose(ids) } catch { setError('Could not save. Please try again.') }
    finally { setPending(false) }
  }
  function toggleMasjid(id: string) {
    return save(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id])
  }

  const allSelected = selected.length === 0

  return (
    <Dialog.Root open={open} onOpenChange={next => { if (!next) { setQuery(''); onClose() } }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25 backdrop-blur-sm"/>
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[51] mx-auto flex max-h-[88dvh] max-w-2xl flex-col overflow-hidden rounded-t-[2rem] bg-[var(--paper)]">
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="h-1 w-10 rounded-full" style={{ background: 'var(--border)' }} />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-6 pb-4">
              <Dialog.Title className="heading">Select masjids</Dialog.Title>
              <button
                onClick={() => { setQuery(''); onClose() }}
                className="round-btn transition-colors active:scale-95"
                style={{ background: 'rgba(31,41,55,0.06)', border: '1px solid rgba(31,41,55,0.08)' }}
                aria-label="Close settings"
              >
                <X className="w-5 h-5" style={{ color: 'var(--text-secondary)' }} />
              </button>
            </div>

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto px-6 pb-safe scroll-momentum">

              <p role="alert" className="text-sm text-red-800">{error}</p>
              <section className="mb-8">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                    Favorite Masjids
                  </p>
                  {!allSelected && (
                    <button
                      onClick={() => save([])}
                      className="min-h-11 text-sm font-medium"
                      style={{ color: '#4F6F52' }}
                    >
                      Show All
                    </button>
                  )}
                </div>

                <Dialog.Description className="muted mb-3">
                  {allSelected
                    ? 'Showing all masjids. Tap to filter.'
                    : `${selected.length} selected`
                  }
                </Dialog.Description>

                <div className="flex flex-col gap-2">
                  <input type="search" placeholder="Search masjid or city" aria-label="Search masjid or city"
              className="mb-2 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3" value={query} onChange={e => setQuery(e.target.value)}/>
            {!matches.length && <p role="status" className="muted">No matches. Try another name.</p>}
            {matches.map(masjid => {
                    const checked = allSelected || selected.includes(masjid.id)
                    return (
                      <button
                        key={masjid.id} aria-pressed={checked} disabled={pending}
                        onClick={() => toggleMasjid(masjid.id)}
                        className="pressable flex min-h-[70px] items-center justify-between rounded-[1.2rem] p-4 transition-colors"
                        style={{ background: 'var(--surface-soft)', border: '1px solid #E7E2D8' }}
                      >
                        <div className="min-w-0 pr-3 text-left">
                          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                            {masjid.name}
                          </p>
                          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{masjid.city}</p>
                        </div>
                        {checked
                          ? <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: '#4F6F52' }} />
                          : <Circle className="w-5 h-5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                        }
                      </button>
                    )
                  })}
                </div>
              </section>

              {/* App info */}
              <div className="pb-6 text-center">
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  IqamaTime · Refreshed daily after midnight CT
                </p>
              </div>
            </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
