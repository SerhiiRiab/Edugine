import type { Metadata } from 'next'
import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { SignOutButton } from '@/components/student/sign-out-button'
import { EdugineMark } from '@/components/brand/edugine-mark'

export const metadata: Metadata = {
  title: 'Мій кабінет — EnGlobal',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

// Student cabinet. Only role 'student'; tutors / coordinators are sent to
// their own cabinet by requireRole.
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole((r) => r === 'student', '/start/login')

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/student" className="inline-flex items-center gap-2 text-violet-700">
            <EdugineMark tone="dark" className="w-7 h-7" />
            <span className="font-extrabold tracking-tight">EnGlobal</span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-slate-500 hidden sm:inline">{profile.fullName ?? profile.email}</span>
            <SignOutButton className="text-slate-500 hover:text-slate-800" />
          </div>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-8">{children}</main>
    </div>
  )
}
