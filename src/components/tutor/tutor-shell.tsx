'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  CalendarDays,
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  Settings,
  LogOut,
  Library,
  Menu,
  X,
  Globe,
  FlaskConical,
  Newspaper,
  Building2,
  Users,
  History,
  ChevronDown,
} from 'lucide-react'
import { AvatarInitials } from '@/components/ui/avatar-initials'
import { WelcomeScreen } from '@/components/onboarding/welcome-screen'
import { OnboardingTour } from '@/components/onboarding/onboarding-tour'
import { EdugineMark } from '@/components/brand/edugine-mark'

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard }

// Grouped menu (2026-12-25 redesign): what a teacher does most comes first.
const TEACH: NavItem[] = [
  { href: '/tutor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tutor/history',   label: 'Lesson history', icon: History },
]
const CONTENT: NavItem[] = [
  { href: '/tutor/lessons',      label: 'My Lessons', icon: GraduationCap },
  { href: '/tutor/programs',     label: 'Programs',   icon: BookOpen },
  { href: '/tutor/content-sets', label: 'Activities', icon: Library },
]
const EXPLORE: NavItem[] = [
  { href: '/public-lessons', label: 'Public Lessons', icon: Globe },
  { href: '/teaching-lab',   label: 'Teaching Lab',   icon: FlaskConical },
  { href: '/blog',           label: 'Blog',           icon: Newspaper },
]

interface Props {
  email: string
  fullName: string | null
  plan: 'free' | 'pro'
  proExpiresAt: string | null
  showWelcome: boolean
  autoStartTour: boolean
  /** Coordinators / admin: link to the school cabinet. */
  showSchoolLink?: boolean
  /** Tutors with assigned students (and coordinators): the Students page. */
  showStudentsLink?: boolean
  /** 146: the teacher has lessons in the school timetable (or runs the school). */
  showScheduleLink?: boolean
  children: React.ReactNode
}

export function TutorShell({ email, fullName, plan, proExpiresAt, showWelcome, autoStartTour, showSchoolLink = false, showStudentsLink = false, showScheduleLink = false, children }: Props) {
  const teach: NavItem[] = [
    ...(showSchoolLink ? [{ href: '/school', label: 'School', icon: Building2 }] : []),
    TEACH[0],
    ...(showScheduleLink ? [{ href: '/tutor/schedule', label: 'Schedule', icon: CalendarDays }] : []),
    ...(showStudentsLink ? [{ href: '/tutor/students', label: 'Students', icon: Users }] : []),
    TEACH[1],
  ]
  const groups: { title: string; items: NavItem[] }[] = [
    { title: 'Teach', items: teach },
    { title: 'Content', items: CONTENT },
    { title: 'Explore', items: EXPLORE },
  ]
  const pathname = usePathname()
  const router = useRouter()
  // Collapsible groups (owner, 2026-12-25), remembered on this device; the
  // group of the open page stays open.
  // Groups start folded (owner, 2026-12-25); the open page's group opens
  // by itself, and any group — that one too — folds on a click. Groups the
  // person opened are remembered on this device.
  const [opened, setOpened] = useState<string[]>([])
  const [foldedHere, setFoldedHere] = useState<string | null>(null)
  useEffect(() => {
    try { setOpened(JSON.parse(localStorage.getItem('tutor-menu-open') ?? '[]')) } catch { /* ignore */ }
  }, [])
  useEffect(() => { setFoldedHere(null) }, [pathname])
  const isOpen = (title: string, hasActive: boolean) => opened.includes(title) || (hasActive && foldedHere !== title)
  const toggleGroup = (title: string, hasActive: boolean) => {
    const nowOpen = isOpen(title, hasActive)
    const next = nowOpen ? opened.filter(t => t !== title) : [...opened, title]
    setOpened(next)
    setFoldedHere(nowOpen && hasActive ? title : null)
    try { localStorage.setItem('tutor-menu-open', JSON.stringify(next)) } catch { /* ignore */ }
  }
  const [mobileOpen, setMobileOpen] = useState(false)
  const [welcomeDismissed, setWelcomeDismissed] = useState(false)

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  function closeMobile() { setMobileOpen(false) }

  // Rendered once for the desktop sidebar and once for the mobile drawer —
  // only tag the desktop copy for the tour so driver.js doesn't highlight
  // whichever instance happens to be display:none on the current viewport.
  const SidebarContent = ({ tourEnabled }: { tourEnabled: boolean }) => (
    <>
      {/* Logo */}
      <div className="px-6 py-5 border-b border-violet-800/60 flex items-center justify-between">
        <span className="inline-flex items-center gap-2.5 text-white"><EdugineMark className="w-8 h-8" /><span className="text-xl font-extrabold tracking-tight">Edugine</span></span>
        {/* Close button — mobile only */}
        <button
          onClick={closeMobile}
          className="md:hidden w-8 h-8 flex items-center justify-center text-violet-300 hover:text-white rounded-lg hover:bg-violet-800/60"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-5">
        {groups.map(group => {
          const hasActive = group.items.some(i => pathname === i.href || pathname.startsWith(i.href + '/'))
          const shut = !isOpen(group.title, hasActive)
          return (
          <div key={group.title}>
            <button type="button" onClick={() => toggleGroup(group.title, hasActive)} aria-expanded={!shut}
              className="mb-1 flex w-full items-center gap-2 rounded-lg px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-400/70 hover:text-violet-200">
              <span className="flex-1 text-left">{group.title}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${shut ? '-rotate-90' : ''}`} />
            </button>
            {!shut && <div className="space-y-0.5">
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(href + '/')
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={closeMobile}
                    data-tour={tourEnabled && href === '/public-lessons' ? 'nav-public-lessons' : undefined}
                    className={`group relative flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-white/10 text-white'
                        : 'text-violet-200/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-gradient-to-b from-fuchsia-400 to-violet-400" />}
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${active ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md shadow-violet-900/40' : 'bg-white/5 text-violet-300 group-hover:text-white'}`}>
                      <Icon className="w-4 h-4 shrink-0" />
                    </span>
                    {label}
                  </Link>
                )
              })}
            </div>}
          </div>
          )
        })}
      </nav>

      {/* User footer */}
      <div className="px-3 py-4 border-t border-violet-800/60 space-y-1">
        <div className="px-3 py-2 flex items-center gap-3">
          <AvatarInitials name={fullName} size="sm" />
          <div className="min-w-0">
            {fullName && (
              <p className="text-sm font-semibold text-white truncate leading-tight">{fullName}</p>
            )}
            <p className="text-xs text-violet-400 truncate">{email}</p>
            {plan === 'pro' ? (
              <span className="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gradient-to-r from-violet-500 to-purple-500 text-white tracking-wide">
                Pro
              </span>
            ) : (
              <span className="inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-900 border border-violet-700 text-violet-400 tracking-wide">
                Free
              </span>
            )}
          </div>
        </div>
        <Link
          href="/tutor/settings"
          onClick={closeMobile}
          className={`flex items-center gap-3 w-full px-3 py-2 rounded-xl text-sm font-medium transition-colors ${pathname.startsWith('/tutor/settings') ? 'bg-white/10 text-white' : 'text-violet-200/80 hover:bg-white/5 hover:text-white'}`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          Settings
        </Link>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium text-violet-300 hover:bg-violet-800/60 hover:text-white transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          Logout
        </button>
      </div>
    </>
  )

  return (
    <div className="bg-slate-50 min-h-screen">

      {/* ── Desktop sidebar ───────────────────────────────────────────────────── */}
      {/* Fixed (not a flex sibling of main) so its height always spans the
          viewport regardless of how tall the page content is — a page
          shorter than the viewport (e.g. Settings) no longer forces the
          whole layout to stretch to fill it. Pages taller than the viewport
          scroll the document normally; this sidebar just stays pinned. */}
      <aside className="nav-scroll hidden md:flex fixed inset-y-0 left-0 z-30 w-60 bg-gradient-to-b from-violet-950 via-violet-950 to-indigo-950 text-white flex-col overflow-y-auto">
        <SidebarContent tourEnabled />
      </aside>

      {/* ── Mobile sidebar backdrop ───────────────────────────────────────────── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={closeMobile}
        />
      )}

      {/* ── Mobile sidebar drawer ─────────────────────────────────────────────── */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-72 bg-violet-950 text-white flex flex-col
        transform transition-transform duration-300 ease-in-out
        md:hidden
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <SidebarContent tourEnabled={false} />
      </aside>

      {/* ── Main column ───────────────────────────────────────────────────────── */}
      <div className="md:pl-60 min-w-0">

        {/* Mobile top bar — sticky (rather than the old shrink-0-above-a-
            clipped-scroll-region) so it still stays visible while the page
            scrolls now that scrolling happens on the document itself. Fixed
            h-14 so in-page sticky headers (top-14 md:top-0) can stick right
            below it instead of overlapping. */}
        <div className="md:hidden sticky top-0 z-20 h-14 flex items-center gap-3 px-4 bg-violet-950 text-white">
          <button
            onClick={() => setMobileOpen(true)}
            className="w-8 h-8 flex items-center justify-center text-violet-300 hover:text-white rounded-lg"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="inline-flex items-center gap-2 text-white"><EdugineMark className="w-6 h-6" /><span className="font-extrabold tracking-tight">Edugine</span></span>
        </div>

        <main>
          {children}
        </main>
      </div>

      {showWelcome && !welcomeDismissed && (
        <WelcomeScreen onDone={() => setWelcomeDismissed(true)} />
      )}

      <Suspense fallback={null}>
        <OnboardingTour autoStart={autoStartTour} />
      </Suspense>
    </div>
  )
}
