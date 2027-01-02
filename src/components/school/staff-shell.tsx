import { requireRole } from '@/lib/auth/current-profile'
import { canManageMapCodes, canManageSchoolTutors, canUseSchoolCabinet, ROLE_LABELS_UK } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { isPlatformOwner } from '@/lib/auth/owner'
import { cookies } from 'next/headers'
import { SchoolShell } from './school-shell'
import { MENU_COOKIE } from '@/lib/school/menu'

// The school menu for coordinators / admins, on /school and on the tutor
// cabinet's pages they open from it (owner, 2026-12-25: the menu must not
// change under them).
export async function StaffShell({ bare = false, children }: { bare?: boolean; children: React.ReactNode }) {
  const profile = await requireRole(canUseSchoolCabinet)
  // New trial requests for the menu badge (soft: 0 before 091).
  const { count } = await createAdminClient().from('trial_requests').select('id', { count: 'exact', head: true }).eq('status', 'new')
  const admin = canManageSchoolTutors(profile.role)
  let initialOpen: string[] | null = null
  try {
    const raw = (await cookies()).get(MENU_COOKIE)?.value
    const parsed: unknown = raw ? JSON.parse(decodeURIComponent(raw)) : null
    if (Array.isArray(parsed)) initialOpen = parsed.filter((x): x is string => typeof x === 'string').slice(0, 10)
  } catch { /* ignore a bad cookie */ }
  return (
    <SchoolShell
      name={profile.fullName ?? profile.email ?? ''}
      roleLabel={ROLE_LABELS_UK[profile.role]}
      admin={admin}
      mapCodes={canManageMapCodes(profile.role)}
      newTrials={count ?? 0}
      owner={admin && isPlatformOwner(profile.email)}
      bare={bare}
      initialOpen={initialOpen}
    >
      {children}
    </SchoolShell>
  )
}
