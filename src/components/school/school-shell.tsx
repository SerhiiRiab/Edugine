'use client'

import { OpenLessonBar } from '@/components/tutor/open-lesson-bar'
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BarChart3, BookMarked, BookUser, CalendarClock, History, BookOpen, Palette, ChevronDown, ShieldCheck, LayoutDashboard, Library, Briefcase, Building2, Globe, KeyRound, Wand2, CalendarDays, GraduationCap, Home, Map as MapIcon, Menu, Package, Sparkles, UserCog, Users, UsersRound, X,
} from 'lucide-react'
import { EdugineMark } from '@/components/brand/edugine-mark'
import { MENU_COOKIE } from '@/lib/school/menu'
import { SignOutButton } from '@/components/student/sign-out-button'

// The coordinator / admin cabinet's shell (2026-12-25 redesign, owner:
// intuitive, stylish, modern): a grouped sidebar like the tutor cabinet's,
// a drawer on phones.


type Item = { href: string; label: string; icon: typeof Home; badge?: number }

export function SchoolShell({ name, roleLabel, admin, mapCodes, newTrials, owner = false, bare = false, initialOpen = null, children }: {
  name: string; roleLabel: string; admin: boolean; mapCodes: boolean; newTrials: number
  /** The platform owner's account: /admin, the lesson generator, Studio. */
  owner?: boolean
  /** The tutor cabinet's pages bring their own width and padding. */
  bare?: boolean
  /** Open groups of the admin's menu, from the cookie (read in StaffShell). */
  initialOpen?: string[] | null
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  // The new grouped, folding menu is the admin's only (owner, 2026-12-25:
  // «ми мали зробити меню тільки адміну»); coordinators keep their menu.
  const adminGroups: { title: string; items: Item[] }[] = [
    // Grouped by the kind of work (owner, 2026-12-25): coordination, sales,
    // content, admin. An item sits where it belongs by topic; admin-only ones
    // just appear for admins inside that group.
    // Home on its own above the groups (owner, 2026-12-25), never folded.
    { title: '', items: [{ href: '/school', label: 'Home', icon: Home }] },
    { title: 'Coordination', items: [
      { href: '/school/schedule', label: 'Schedule', icon: CalendarDays },
      { href: '/school/students', label: 'Students', icon: GraduationCap },
      { href: '/school/groups', label: 'Groups', icon: UsersRound },
      { href: '/school/companies', label: 'Companies', icon: Building2 },
      { href: '/school/report', label: 'Report', icon: BarChart3 },
      { href: '/school/programs', label: 'Teacher programs', icon: BookUser },
      { href: '/school/users', label: 'Users', icon: UserCog },
    ] },
    { title: 'Sales', items: [
      { href: '/school/trials', label: 'Trial lessons', icon: Sparkles, badge: newTrials },
      ...(admin ? [{ href: '/school/packages', label: 'Packages', icon: Package }] : []),
    ] },
    // Their own teaching: the tutor cabinet's pages (they open with this menu).
    { title: 'Teaching', items: [
      { href: '/tutor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/tutor/schedule', label: 'My schedule', icon: CalendarClock },
      { href: '/tutor/history', label: 'Lesson history', icon: History },
    ] },
    { title: 'Content', items: [
      { href: '/tutor/lessons', label: 'My Lessons', icon: BookMarked },
      { href: '/tutor/programs', label: 'My Programs', icon: BookOpen },
      { href: '/tutor/content-sets', label: 'Activities', icon: Library },
      ...(mapCodes ? [{ href: '/school/map-coverage', label: 'Map coverage', icon: MapIcon }] : []),
      ...(owner ? [
        { href: '/admin/lesson-generator', label: 'Lesson generator', icon: Wand2 },
        { href: '/studio', label: 'Studio', icon: Palette },
      ] : []),
    ] },
    ...(admin ? [{ title: 'Admin', items: [
      { href: '/school/admin', label: 'Control room', icon: ShieldCheck },
      { href: '/school/teachers', label: 'Teachers', icon: Briefcase },
      { href: '/school/api-keys', label: 'API keys', icon: KeyRound },
      ...(owner ? [{ href: '/admin', label: 'Platform', icon: Globe }] : []),
    ] }] : []),
  ]
  // Collapsible groups (owner, 2026-12-25): a click on a group's title folds
  // it; remembered on this device. The group of the open page stays open.
  const coordinatorGroups: { title: string; items: Item[] }[] = [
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
      ...(mapCodes ? [{ href: '/school/map-coverage', label: 'Map coverage', icon: MapIcon }] : []),
      { href: '/tutor/dashboard', label: 'Lessons', icon: Users },
    ] },
  ]
  const groups = admin ? adminGroups : coordinatorGroups
  // Admin's folding groups (owner, 2026-12-25: «моє меню пригає»): which
  // groups are open is kept in a cookie and read on the server, so the menu
  // renders as left on every page — nothing opens or folds by itself, not
  // even the group of the page you are on (owner: «координація сама
  // відкривається» on Home).
  const [opened, setOpened] = useState<string[]>(initialOpen ?? [])
  const save = (next: string[]) => {
    setOpened(next)
    document.cookie = `${MENU_COOKIE}=${encodeURIComponent(JSON.stringify(next))}; path=/; max-age=31536000; samesite=lax`
  }
  const isOpen = (title: string, _hasActive?: boolean) => !admin || !title || opened.includes(title)
  const toggle = (title: string, _hasActive?: boolean) => save(opened.includes(title) ? opened.filter(t => t !== title) : [...opened, title])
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
      <nav className={admin ? 'nav-scroll flex-1 space-y-3 overflow-y-auto px-3 py-4' : 'flex-1 space-y-5 overflow-y-auto px-3 py-4'}>
        {groups.map(g => {
          const hasActive = g.items.some(i => isActive(i.href))
          const shut = !isOpen(g.title, hasActive)
          const badges = g.items.reduce((n, i) => n + (i.badge ?? 0), 0)
          return (
            <div key={g.title || 'top'}>
              {!g.title ? null : !admin ? (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-400/70">{g.title}</p>
              ) : (
              <button type="button" onClick={() => toggle(g.title, hasActive)} aria-expanded={!shut}
                className="mb-1 flex w-full items-center gap-2 rounded-lg px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-400/70 hover:text-violet-200">
                <span className="flex-1 text-left">{g.title}</span>
                {shut && badges > 0 && <span className="rounded-full bg-fuchsia-500 px-1.5 py-0.5 text-[10px] font-bold normal-case tracking-normal text-white">{badges}</span>}
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${shut ? '-rotate-90' : ''}`} />
              </button>
              )}
              {!shut && (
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
              )}
            </div>
          )
        })}
      </nav>
      <div className="border-t border-white/10 px-5 py-4">
        <p className="truncate text-sm font-semibold">{name}</p>
        <p className="text-xs text-violet-300/80">{roleLabel}</p>
        {admin && <Link href="/tutor/settings" onClick={() => setOpen(false)} className="mt-3 block text-sm text-violet-300 hover:text-white">Settings</Link>}
        <SignOutButton className={`${admin ? 'mt-1' : 'mt-3'} text-sm text-violet-300 hover:text-white`} redirectTo="/login" label="Sign out" />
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
        {bare
          ? <><OpenLessonBar className="mx-auto max-w-6xl px-4 pt-4 md:px-8" />{children}</>
          : <div className="mx-auto max-w-6xl px-4 py-8 md:px-8"><OpenLessonBar className="mb-6" />{children}</div>}
      </main>
    </div>
  )
}
