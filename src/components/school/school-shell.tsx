'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BarChart3, BookOpen, ShieldCheck, LayoutDashboard, Library, Briefcase, Building2, Globe, KeyRound, Wand2, CalendarDays, GraduationCap, Home, Map as MapIcon, Menu, Package, Sparkles, UserCog, Users, UsersRound, X,
} from 'lucide-react'
import { EdugineMark } from '@/components/brand/edugine-mark'
import { SignOutButton } from '@/components/student/sign-out-button'

// The coordinator / admin cabinet's shell (2026-12-25 redesign, owner:
// intuitive, stylish, modern): a grouped sidebar like the tutor cabinet's,
// a drawer on phones.

type Item = { href: string; label: string; icon: typeof Home; badge?: number }

export function SchoolShell({ name, roleLabel, admin, mapCodes, newTrials, owner = false, children }: {
  name: string; roleLabel: string; admin: boolean; mapCodes: boolean; newTrials: number
  /** The platform owner's account: /admin, the lesson generator, Studio. */
  owner?: boolean
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const groups: { title: string; items: Item[] }[] = [
    { title: 'Today', items: [
      { href: '/school', label: 'Home', icon: Home },
      { href: '/school/schedule', label: 'Schedule', icon: CalendarDays },
      { href: '/school/trials', label: 'Trial lessons', icon: Sparkles, badge: newTrials },
    ] },
    { title: 'People', items: [
      { href: '/school/students', label: 'Students', icon: GraduationCap },
      { href: '/school/groups', label: 'Groups', icon: UsersRound },
      { href: '/school/companies', label: 'Companies', icon: Building2 },
      { href: '/school/users', label: 'Users', icon: UserCog },
    ] },
    { title: 'Teaching', items: [
      { href: '/school/programs', label: 'Programs', icon: BookOpen },
      { href: '/school/report', label: 'Report', icon: BarChart3 },
      // The tutor cabinet's own pages (owner, 2026-12-25: «а активності? та дашборд?»).
      { href: '/tutor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/tutor/lessons', label: 'My Lessons', icon: GraduationCap },
      { href: '/tutor/content-sets', label: 'Activities', icon: Library },
    ] },
    // The admin's cabinet (owner, 2026-12-25): only the pages nobody else can
    // open, nothing that is elsewhere in the menu.
    ...(admin ? [{ title: 'Admin', items: [
      { href: '/school/admin', label: 'Control room', icon: ShieldCheck },
      { href: '/school/teachers', label: 'Teachers', icon: Briefcase },
      { href: '/school/packages', label: 'Packages', icon: Package },
      ...(mapCodes ? [{ href: '/school/map-coverage', label: 'Map coverage', icon: MapIcon }] : []),
      { href: '/tutor/settings#api-keys', label: 'API keys', icon: KeyRound },
      ...(owner ? [
        { href: '/admin', label: 'Platform', icon: Globe },
        { href: '/admin/lesson-generator', label: 'Lesson generator', icon: Wand2 },
        { href: '/studio', label: 'Studio', icon: Sparkles },
      ] : []),
    ] }] : []),
  ]
  const isActive = (href: string) => (href === '/school' ? pathname === '/school' : pathname === href || pathname.startsWith(`${href}/`))

  const nav = (
    <div className="flex h-full flex-col">
      <Link href="/school" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-5 py-5 border-b border-white/10">
        <EdugineMark tone="light" className="w-8 h-8" />
        <span className="leading-tight">
          <span className="block font-extrabold tracking-tight">EnGlobal</span>
          <span className="block text-[11px] text-violet-300/80">School cabinet</span>
        </span>
      </Link>
      <nav className="nav-scroll flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {groups.map(g => (
          <div key={g.title}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-400/70">{g.title}</p>
            <div className="space-y-0.5">
              {g.items.map(({ href, label, icon: Icon, badge }) => {
                const active = isActive(href)
                return (
                  <Link key={href} href={href} onClick={() => setOpen(false)}
                    className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${active ? 'bg-white/10 text-white' : 'text-violet-200/80 hover:bg-white/5 hover:text-white'}`}>
                    {active && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-fuchsia-400 to-violet-400" />}
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${active ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md shadow-violet-900/40' : 'bg-white/5 text-violet-300 group-hover:text-white'}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="flex-1">{label}</span>
                    {!!badge && <span className="rounded-full bg-fuchsia-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{badge}</span>}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 px-5 py-4">
        <p className="truncate text-sm font-semibold">{name}</p>
        <p className="text-xs text-violet-300/80">{roleLabel}</p>
        <SignOutButton className="mt-3 text-sm text-violet-300 hover:text-white" redirectTo="/login" label="Sign out" />
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 bg-gradient-to-b from-violet-950 via-violet-950 to-indigo-950 text-white md:block">{nav}</aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/80 px-4 backdrop-blur md:hidden">
        <Link href="/school" className="inline-flex items-center gap-2 text-violet-700">
          <EdugineMark tone="dark" className="w-7 h-7" /><span className="font-extrabold tracking-tight">School</span>
        </Link>
        <button type="button" onClick={() => setOpen(true)} aria-label="Menu" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><Menu className="w-5 h-5" /></button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-gradient-to-b from-violet-950 to-indigo-950 text-white shadow-2xl">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute right-3 top-4 rounded-lg p-1.5 text-violet-300 hover:bg-white/10"><X className="w-5 h-5" /></button>
            {nav}
          </aside>
        </div>
      )}
      <main className="md:pl-60">
        <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">{children}</div>
      </main>
    </div>
  )
}
