'use client'

import { useState } from 'react'
import { CheckCircle2, Circle, LogOut, BookOpen } from 'lucide-react'
import { Masjid } from '@/types'
import { useSettings } from '@/hooks/useSettings'
import { usePrivateAuth } from '@/hooks/usePrivateAuth'
import FirstVisitGuide from '@/components/first-visit-guide'
import BottomNav from '@/components/bottom-nav'
import PrivateAuthModal from '@/components/private-auth-modal'

interface Props {
  masjids: Masjid[]
}

export default function SettingsPageClient({ masjids }: Props) {
  const [query, setQuery] = useState('')
  const matches = masjids.filter(m => (m.name + ' ' + m.city).toLowerCase().includes(query.toLowerCase().trim()))
  const { settings, toggleMasjid, requiresLogin, clearLoginRequirement, syncPrivateSettings } = useSettings()
  const { session, isLoggedIn, logout } = usePrivateAuth()
  const [authOpen, setAuthOpen] = useState(false)

  const allSelected = settings.selectedMasjidIds.length === 0

  const handleToggleMasjid = (id: string) => {
    if (!isLoggedIn) {
      setAuthOpen(true)
      return
    }
    toggleMasjid(id)
  }

  const handleShowAll = () => {
    if (!isLoggedIn) {
      setAuthOpen(true)
      return
    }
    settings.selectedMasjidIds.forEach(id => toggleMasjid(id))
  }

  const handleCloseAuth = () => {
    setAuthOpen(false)
    clearLoginRequirement()
  }

  return (
    <main
      className="mx-auto max-w-2xl min-h-screen bg-[--background] scrollbar-none"
      style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)' }}
    >
      <div className="px-6 pb-2 pt-2">
        <div className="mb-1 flex items-center gap-2">
          <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>Settings</h1>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Preferences and privacy</p>
      </div>

      <div className="px-6 pb-32 pt-4">
        <section className="mb-6">
          <p
            className="mb-3 text-[0.65rem] font-semibold uppercase tracking-[0.18em]"
            style={{ color: 'var(--text-muted)' }}
          >
            Private Profile
          </p>

          <div className="profile-block">
            <div aria-hidden className="profile-emblem"/>
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold">{isLoggedIn ? '@' + session?.username : 'My private profile'}</p>
              <p className="mt-1 text-xs">{isLoggedIn ? 'Preferences and progress' : 'Save your favorites and prayer history.'}</p>
            </div>
            {isLoggedIn ? <button className="round-btn" aria-label="Log out" onClick={logout}><LogOut size={17}/></button>
              : <button className="action" onClick={() => setAuthOpen(true)}>Log in</button>}
          </div>
        </section>
        <section className="mb-6">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('iqamatime:open-guide'))}
              className="pressable flex items-center gap-3 rounded-[1.2rem] p-4 text-left"
              style={{ background: '#FFFFFF', border: '1px solid #E7E2D8', boxShadow: '0 1px 4px rgba(31,41,55,0.05)' }}
            >
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ background: 'rgba(79,111,82,0.12)', color: '#4F6F52' }}
              >
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>How to use</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Reopen the intro guide</p>
              </div>
            </button>
          </div>
        </section>

        <section className="mb-8">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>
              Favorite Masjids
            </p>
            {!allSelected && (
              <button
                onClick={handleShowAll}
                className="min-h-11 text-sm font-medium"
                style={{ color: '#4F6F52' }}
              >
                Show All
              </button>
            )}
          </div>

          <p className="mb-3 text-xs" style={{ color: 'var(--text-muted)' }}>
            {isLoggedIn
              ? allSelected
                ? 'Showing all masjids. Tap to filter.'
                : `${settings.selectedMasjidIds.length} selected`
              : 'Log in to save personal masjid preferences.'
            }
          </p>

          <div className="flex flex-col gap-2">
            <input type="search" placeholder="Search masjid or city" aria-label="Search masjid or city"
              className="mb-2 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3" value={query} onChange={e => setQuery(e.target.value)}/>
            {!matches.length && <p role="status" className="muted">No matches. Try another name.</p>}
            {matches.map(masjid => {
              const selected = allSelected || settings.selectedMasjidIds.includes(masjid.id)
              return (
                <button
                  key={masjid.id}
                  onClick={() => handleToggleMasjid(masjid.id)}
                  className="pressable flex min-h-[70px] items-center justify-between rounded-[1.2rem] p-4 transition-colors"
                  style={{ background: '#FFFFFF', border: '1px solid #E7E2D8', boxShadow: '0 1px 4px rgba(31,41,55,0.05)' }}
                >
                  <div className="min-w-0 pr-3 text-left">
                    <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{masjid.name}</p>
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{masjid.city}</p>
                  </div>
                  {selected && isLoggedIn
                    ? <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: '#4F6F52' }} />
                    : <Circle className="w-5 h-5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                  }
                </button>
              )
            })}
          </div>
        </section>

        <div className="text-center">
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>IqamaTime · Refreshed daily after midnight CT</p>
        </div>
      </div>

      <PrivateAuthModal
        open={authOpen || requiresLogin}
        reason="Create a private username and PIN before saving masjid preferences."
        onClose={handleCloseAuth}
        onSuccess={() => syncPrivateSettings()}
      />

      <FirstVisitGuide manualOnly/>
      <BottomNav />
    </main>
  )
}
