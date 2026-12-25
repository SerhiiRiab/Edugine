import type { Metadata } from 'next'
import { requireRole } from '@/lib/auth/current-profile'
import { canManageMapCodes, canManageSchoolTutors, canUseSchoolCabinet, ROLE_LABELS } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { SchoolShell } from '@/components/school/school-shell'
import { isPlatformOwner } from '@/lib/auth/owner'

export const metadata: Metadata = {
  title: 'School — Edugine',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

// School cabinet: coordinators and admin only.
export default async function SchoolLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole(canUseSchoolCabinet)

  // New trial requests for the menu badge (soft: 0 before 091).
  const { count } = await createAdminClient().from('trial_requests').select('id', { count: 'exact', head: true }).eq('status', 'new')

  return (
    <SchoolShell
      name={profile.fullName ?? profile.email ?? ''}
      roleLabel={ROLE_LABELS[profile.role]}
      admin={canManageSchoolTutors(profile.role)}
      mapCodes={canManageMapCodes(profile.role)}
      newTrials={count ?? 0}
      owner={canManageSchoolTutors(profile.role) && isPlatformOwner(profile.email)}
    >
      {children}
    </SchoolShell>
  )
}
