'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BookOpen, ClipboardCheck, Home, Languages, Map } from 'lucide-react'

// Student cabinet navigation (2026-12-25 redesign): tabs in the header on
// wide screens, a bottom tab bar on phones (students use phones most).

export const STUDENT_NAV = [
  { href: '/student', label: 'Головна', icon: Home },
  { href: '/student/map', label: 'Карта', icon: Map },
  { href: '/student/lessons', label: 'Уроки', icon: BookOpen },
  { href: '/student/homework', label: 'Домашнє', icon: ClipboardCheck },
  { href: '/student/words', label: 'Словник', icon: Languages },
] as const

function isActive(path: string, href: string) {
  return href === '/student' ? path === '/student' : path === href || path.startsWith(`${href}/`)
}

export function StudentTopNav() {
  const path = usePathname() ?? ''
  return (
    <nav className="hidden md:flex items-center gap-1 rounded-full bg-slate-100/80 p-1">
      {STUDENT_NAV.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${isActive(path, href) ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}

export function StudentBottomNav() {
  const path = usePathname() ?? ''
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/80 bg-white/90 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5">
        {STUDENT_NAV.map(({ href, label, icon: Icon }) => {
          const on = isActive(path, href)
          return (
            <Link key={href} href={href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${on ? 'text-violet-700' : 'text-slate-500'}`}>
              <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${on ? 'bg-violet-100' : ''}`}>
                <Icon className="w-[18px] h-[18px]" />
              </span>
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
