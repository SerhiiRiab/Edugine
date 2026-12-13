import { requireRole } from '@/lib/auth/current-profile'
import { createAdminClient } from '@/lib/supabase/admin'
import { canUseSchoolCabinet, toRole, assignableRoles, cleanGoals, type Role } from '@/lib/auth/roles'
import { UsersTable, type SchoolUserRow } from './users-table'

export default async function SchoolHomePage() {
  const me = await requireRole(canUseSchoolCabinet)
  // Service role after the role check above: emails are hidden from
  // end-user roles (086_hide_profile_emails.sql).
  const { data, error } = await createAdminClient()
    .from('profiles')
    .select('id, email, full_name, role, goals, goal_note, created_at')
    .order('created_at', { ascending: false })
    .limit(1000)

  const rows: SchoolUserRow[] = (data ?? []).map((p) => {
    const role = toRole(p.role)
    return {
      id: p.id as string,
      email: (p.email as string | null) ?? null,
      fullName: (p.full_name as string | null) ?? null,
      role,
      goals: cleanGoals(p.goals),
      goalNote: (p.goal_note as string | null) ?? null,
      createdAt: p.created_at as string,
      assignable: assignableRoles(me.role, me.user.id, { id: p.id as string, role }) as Role[],
    }
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Users</h1>
        <p className="text-slate-500 text-sm mt-1">
          Students, tutors and coordinators. Student maps, answers and trial-lesson requests will appear here
          in the next stages.
        </p>
      </div>
      {error ? (
        <p className="text-sm text-red-600">Could not load users: {error.message}</p>
      ) : (
        <UsersTable rows={rows} />
      )}
    </div>
  )
}
