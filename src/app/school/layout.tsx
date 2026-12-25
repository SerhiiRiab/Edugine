import type { Metadata } from 'next'
import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { canManageMapCodes, canManageSchoolTutors, canUseSchoolCabinet, ROLE_LABELS } from '@/lib/auth/roles'
import { SignOutButton } from '@/components/student/sign-out-button'
import { EdugineMark } from '@/components/brand/edugine-mark'

export const metadata: Metadata = {
  title: 'School — Edugine',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

// School cabinet: coordinators and admin only.
export default async function SchoolLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole(canUseSchoolCabinet)

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/school" className="inline-flex items-center gap-2 text-violet-700">
              <EdugineMark tone="dark" className="w-7 h-7" />
              <span className="font-extrabold tracking-tight">School</span>
            </Link>
            <Link href="/school/students" className="text-sm text-slate-500 hover:text-slate-800">Students</Link>
            {canManageSchoolTutors(profile.role) && (
              <Link href="/school/teachers" className="text-sm text-slate-500 hover:text-slate-800">Teachers</Link>
            )}
            {canManageSchoolTutors(profile.role) && (
              <Link href="/school/packages" className="text-sm text-slate-500 hover:text-slate-800">Packages</Link>
            )}
            <Link href="/school/groups" className="text-sm text-slate-500 hover:text-slate-800">Groups</Link>
            <Link href="/school/schedule" className="text-sm text-slate-500 hover:text-slate-800">Schedule</Link>
            <Link href="/school/programs" className="text-sm text-slate-500 hover:text-slate-800">Programs</Link>
            <Link href="/school/report" className="text-sm text-slate-500 hover:text-slate-800">Report</Link>
            {canManageMapCodes(profile.role) && (
              <Link href="/school/map-coverage" className="text-sm text-slate-500 hover:text-slate-800">Map coverage</Link>
            )}
            <Link href="/tutor/dashboard" className="text-sm text-slate-500 hover:text-slate-800">Lessons</Link>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-slate-500 hidden sm:inline">
              {profile.fullName ?? profile.email} · {ROLE_LABELS[profile.role]}
            </span>
            <SignOutButton className="text-slate-500 hover:text-slate-800" redirectTo="/login" label="Sign out" />
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-8">{children}</main>
    </div>
  )
}
