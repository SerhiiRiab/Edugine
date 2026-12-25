import type { Metadata } from 'next'
import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { SignOutButton } from '@/components/student/sign-out-button'
import { EdugineMark } from '@/components/brand/edugine-mark'
import { StudentBottomNav, StudentTopNav } from '@/components/student/student-nav'

export const metadata: Metadata = {
  title: 'Мій кабінет — EnGlobal',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('') || '?'
}

// Student cabinet. Only role 'student'; tutors / coordinators are sent to
// their own cabinet by requireRole.
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole((r) => r === 'student', '/start/login')
  const name = profile.fullName ?? profile.email ?? ''

  return (
    <div className="min-h-screen bg-slate-50 bg-[radial-gradient(ellipse_80%_40%_at_50%_-10%,rgba(139,92,246,0.12),transparent)]">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-lg">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link href="/student" className="inline-flex items-center gap-2 text-violet-700 shrink-0">
            <EdugineMark tone="dark" className="w-8 h-8" />
            <span className="font-extrabold tracking-tight text-lg">EnGlobal</span>
          </Link>
          <StudentTopNav />
          <div className="flex items-center gap-3 shrink-0">
            <span title={name} className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-sm font-bold text-white shadow-sm">
              {initials(name)}
            </span>
            <SignOutButton className="text-sm text-slate-500 hover:text-slate-800" />
          </div>
        </div>
      </header>
      <main className="max-w-4xl mx-auto px-4 pt-6 pb-28 md:py-10">{children}</main>
      <StudentBottomNav />
    </div>
  )
}
