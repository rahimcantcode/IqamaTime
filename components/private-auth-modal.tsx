'use client'

import { useState } from 'react'
import { useHydrated } from '@/hooks/useHydrated'
import * as Dialog from '@radix-ui/react-dialog'
import { Lock, UserRound, X } from 'lucide-react'
import { createPrivateProfile, loginPrivateProfile, PrivateUserSession } from '@/lib/private-auth'

interface Props {
  open: boolean
  reason?: string
  onClose: () => void
  onSuccess?: (session: PrivateUserSession) => void
}

export default function PrivateAuthModal({ open, reason, onClose, onSuccess }: Props) {
  const [mode, setMode] = useState<'login' | 'create'>('login')
  const [username, setUsername] = useState('')
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const mounted = useHydrated()

  if (!open || !mounted) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const session = mode === 'create'
        ? await createPrivateProfile(username, pin)
        : await loginPrivateProfile(username, pin)

      setUsername('')
      setPin('')
      onSuccess?.(session)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return <Dialog.Root open={open} onOpenChange={next => { if (!next) onClose() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[9998] bg-black/25 backdrop-blur-sm"/>
      <Dialog.Content className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[9999] mx-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-[1.8rem] bg-white shadow-xl sm:inset-y-0 sm:my-auto sm:h-fit" onOpenAutoFocus={event => event.preventDefault()}>
        <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-5">
          <div>
            <div aria-hidden className={'profile-emblem ' + mode}/>
            <Dialog.Title className="heading">
              {mode === 'create' ? 'Create a profile' : 'Welcome back'}
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {reason ?? 'Use a username and private PIN to save your personal progress.'}
            </Dialog.Description>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="round-btn"
            style={{ background: 'rgba(31,41,55,0.05)', color: 'var(--text-secondary)' }}
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-5 mb-4 grid grid-cols-2 rounded-full p-1" style={{ background: 'rgba(31,41,55,0.06)' }}>
          {(['login', 'create'] as const).map(value => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setMode(value)
                setError('')
              }}
              aria-pressed={mode === value}
              className="min-h-11 rounded-full px-3 py-2 text-sm font-semibold transition-all"
              style={
                mode === value
                  ? { background: '#FFFFFF', color: 'var(--text-primary)', boxShadow: '0 1px 4px rgba(31,41,55,0.10)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              {value === 'login' ? 'Log in' : 'Create'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="px-5 pb-5">
          <label className="mb-3 block">
            <span className="mb-1 block text-[0.65rem] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>
              Username
            </span>
            <div className="flex items-center gap-2 rounded-2xl border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--background)' }}>
              <UserRound className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
              <input
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </div>
          </label>

          <label className="mb-3 block">
            <span className="mb-1 block text-[0.65rem] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>
              Private PIN
            </span>
            <div className="flex items-center gap-2 rounded-2xl border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--background)' }}>
              <Lock className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
              <input
                value={pin}
                onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                type="password"
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </div>
          </label>

          {error && (
            <p className="mb-3 rounded-2xl px-3 py-2 text-xs" style={{ background: 'rgba(220,38,38,0.08)', color: '#B91C1C' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="pressable w-full rounded-full py-3 text-sm font-semibold disabled:opacity-60"
            style={{ background: 'var(--forest)', color: '#FFFFFF' }}
          >
            {loading ? 'Please wait...' : mode === 'create' ? 'Create profile' : 'Log in'}
          </button>

          <p className="mt-3 text-center text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            No email needed for now. Your username and PIN keep your progress separate from other users.
          </p>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
