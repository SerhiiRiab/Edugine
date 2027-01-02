import type { Metadata } from 'next'
import { StaffShell } from '@/components/school/staff-shell'
import { ENGLOBAL_ICONS } from '@/components/brand/englobal-mark'

export const metadata: Metadata = {
  icons: ENGLOBAL_ICONS,
  title: 'School — EnGlobal',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

// School cabinet: coordinators and admin only (checked in StaffShell).
export default function SchoolLayout({ children }: { children: React.ReactNode }) {
  return <StaffShell>{children}</StaffShell>
}
