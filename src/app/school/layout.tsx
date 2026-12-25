import type { Metadata } from 'next'
import { StaffShell } from '@/components/school/staff-shell'

export const metadata: Metadata = {
  title: 'School — Edugine',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

// School cabinet: coordinators and admin only (checked in StaffShell).
export default function SchoolLayout({ children }: { children: React.ReactNode }) {
  return <StaffShell>{children}</StaffShell>
}
