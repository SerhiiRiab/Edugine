import type { Metadata } from 'next'
import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { canUseHrCabinet } from '@/lib/auth/roles'
import { SignOutButton } from '@/components/student/sign-out-button'
import { EnGlobalWordmark, ENGLOBAL_ICONS } from '@/components/brand/englobal-mark'

export const metadata: Metadata = {
  icons: ENGLOBAL_ICONS,
  title: 'Звіт компанії — EnGlobal',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

// The company HR cabinet (stage 16, 164). Only role 'hr'.
export default async function HrLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole(canUseHrCabinet)
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/hr" className="inline-flex items-center gap-2 text-brand-700"><EnGlobalWordmark className="h-6" /></Link>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-slate-500 sm:inline">{profile.fullName ?? profile.email}</span>
            <SignOutButton className="text-slate-500 hover:text-slate-800" redirectTo="/login" />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  )
}
