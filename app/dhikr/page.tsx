'use client'

import Link from "next/link"
import { useState } from "react"
import { ArrowRight, ChevronRight, Search, X } from "lucide-react"
import {
  Sparkles, Sun, Moon, Heart, Star, Clock, Navigation,
  LogIn, LogOut, Compass, Shield, Plane, Mic, MessageCircle, Sunset,
  type LucideIcon,
} from 'lucide-react'
import BottomNav from '@/components/bottom-nav'
import { DHIKR_HERO_CARD, DHIKR_SECTIONS } from '@/lib/dhikr-data'

const ICON_MAP: Record<string, LucideIcon> = {
  Sparkles, Sun, Moon, Heart, Star, Clock, Navigation,
  LogIn, LogOut, Compass, Shield, Plane, Mic, MessageCircle, Sunset,
}

const daily = [
  { id: 'morning', icon: Sun, title: 'Morning', note: 'After Fajr' },
  { id: 'evening', icon: Moon, title: 'Evening', note: 'After Asr' },
]

export default function DhikrPage() {
  const [search, setSearch] = useState(false)
  const [query, setQuery] = useState('')
  const term = query.toLowerCase().trim()
  const library = [DHIKR_HERO_CARD, ...DHIKR_SECTIONS.flatMap(s => s.cards)].filter(card =>
    term ? (card.title + ' ' + card.description).toLowerCase().includes(term)
      : card !== DHIKR_HERO_CARD && !daily.some(item => item.id === card.id))
  return <main className="page-wrap">
    <header className="mb-5 flex items-center justify-between">
      <div><h1>Dhikr</h1><p className="muted mt-1">Remembrance for your day</p></div>
      <button className="round-btn" aria-expanded={search} aria-label={search ? 'Close search' : 'Search dhikr'}
        onClick={() => { setSearch(!search); setQuery('') }}>{search ? <X size={20}/> : <Search size={20}/>}</button>
    </header>
    {search && <input type="search" autoFocus aria-label="Search dhikr and duas" placeholder="Search dhikr and duas"
      className="mb-4 w-full rounded-xl border border-stone-300 bg-white p-3" value={query} onChange={e => setQuery(e.target.value)}/>}
    {!term && <>
      <Link href="/dhikr/post-salah" className="remembrance pressable">
        <span className="eyebrow">After salah</span>
        <span lang="ar" dir="rtl" className="text-3xl">سُبْحَانَ اللَّهِ</span>
        <strong>Post-salah dhikr</strong>
        <span className="flex items-center gap-2 text-sm font-medium">Begin dhikr <ArrowRight size={16}/></span>
      </Link>
      <h2 className="heading mb-3 mt-6">Daily remembrance</h2>
      <div className="daily-pair">
        {daily.map(({id, title, icon: Icon, note}) =>
          <Link key={id} href={'/dhikr/'+id} className={'pressable '+id}>
            <Icon size={22}/><strong>{title}</strong><span>{note}</span>
          </Link>)}
      </div>
    </>}
    <h2 className="heading mb-1 mt-6">{term ? 'Search results' : 'Dua library'}</h2>
    {!library.length && <p className="muted" role="status">No matches. Try a different name.</p>}
    {library.map(card => {
      const Icon = ICON_MAP[card.icon] ?? Heart
      return <Link key={card.id} href={'/dhikr/'+card.id} className="library-row">
        <span><Icon size={19}/></span>
        <div className="flex-1"><strong>{card.title}</strong><p className="muted">{card.description}</p></div>
        <ChevronRight size={17}/>
      </Link>
    })}
    <BottomNav/>
  </main>
}
