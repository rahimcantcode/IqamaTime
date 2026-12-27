'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { TrendingUp, Bell, Home, BookOpen, Settings } from 'lucide-react'

const TABS = [
  { href: '/progress', icon: TrendingUp, label: 'Progress' },
  { href: '/updates', icon: Bell, label: 'Updates' },
  { href: '/', icon: Home, label: 'Home' },
  { href: '/dhikr', icon: BookOpen, label: 'Dhikr' },
  { href: '/settings', icon: Settings, label: 'Settings' },
] as const

export default function BottomNav() {
  const pathname = usePathname()

  return (
    <nav aria-label="Primary" className="tab-bar">
      <div>
        {TABS.map(({ href, icon: Icon, label }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return <Link key={href} href={href} aria-current={active ? 'page' : undefined}>
            <span><Icon aria-hidden size={21} strokeWidth={active ? 2.1 : 1.7}/></span>
            {label}
          </Link>
        })}
      </div>
    </nav>
  )
}
