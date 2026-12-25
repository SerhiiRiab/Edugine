import { requireRole } from '@/lib/auth/current-profile'
import { createAdminClient } from '@/lib/supabase/admin'
import { canUseSchoolCabinet, canManageSchoolTutors, toRole, assignableRoles, cleanGoals, type Role } from '@/lib/auth/roles'
import { UsersTable, type SchoolUserRow } from '../users-table'

export const dynamic = 'force-dynamic'

// Every account and the public tests (moved here from the school home in the
// 2026-12-25 redesign).
export default async function SchoolUsersPage() {
  const me = await requireRole(canUseSchoolCabinet)
  // Service role after the role check above: emails are hidden from
  // end-user roles (086_hide_profile_emails.sql).
  const { data, error } = await createAdminClient()
    .from('profiles')
    .select('id, email, full_name, role, goals, goal_note, created_at, school_tutor')
    .order('created_at', { ascending: false })
    .limit(1000)

  // Tutors from outside the school (not marked Englobal, 113) are listed
  // for admins only (owner's rule, 2026-12-18).
  const seesOutsideTutors = canManageSchoolTutors(me.role)
  const rows: SchoolUserRow[] = (data ?? [])
    .filter((p) => seesOutsideTutors || toRole(p.role) !== 'tutor' || (p.school_tutor as boolean | null) === true)
    .map((p) => {
      const role = toRole(p.role)
      return {
        id: p.id as string,
        email: (p.email as string | null) ?? null,
        fullName: (p.full_name as string | null) ?? null,
        role,
        goals: cleanGoals(p.goals),
        goalNote: (p.goal_note as string | null) ?? null,
        createdAt: p.created_at as string,
        schoolTutor: (p.school_tutor as boolean | null) === true,
        assignable: assignableRoles(me.role, me.user.id, { id: p.id as string, role }) as Role[],
      }
    })

  // Self-serve tests (087): public link + how many students started / finished.
  const admin = createAdminClient()
  const { data: tests } = await admin
    .from('lessons')
    .select('id, slug, title')
    .eq('self_serve', true)
    .not('slug', 'is', null)
  const { data: testSessions } = tests && tests.length
    ? await admin.from('sessions').select('lesson_id, status').not('student_id', 'is', null).in('lesson_id', tests.map(t => t.id))
    : { data: [] as { lesson_id: string; status: string }[] }
  const site = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.edugine.app'

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">Users</h1>
        <p className="text-sm text-slate-500 mt-1">Every account: students, teachers, coordinators. Roles and the «Englobal» mark are changed here.</p>
      </div>
      <section className="space-y-3">
        {error ? (
          <p className="text-sm text-red-600">Could not load users: {error.message}</p>
        ) : (
          <UsersTable rows={rows} canMarkSchoolTutors={canManageSchoolTutors(me.role)} />
        )}
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-800">Public tests</h2>
        {!tests || tests.length === 0 ? (
          <p className="text-sm text-slate-500">
            No public tests yet. Mark a lesson as a self-serve test in Supabase:{' '}
            <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">UPDATE lessons SET self_serve = true, slug = &apos;karta-diagnostyka&apos; WHERE id = &apos;…&apos;;</code>
          </p>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {tests.map(t => {
              const mine = (testSessions ?? []).filter(s => s.lesson_id === t.id)
              const done = mine.filter(s => s.status === 'finished').length
              const url = `${site}/test/${t.slug}`
              return (
                <div key={t.id} className="px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
                  <span className="font-medium text-slate-800">{t.title}</span>
                  <a href={url} target="_blank" rel="noreferrer" className="text-violet-600 hover:underline break-all">{url}</a>
                  <span className="text-slate-500 ml-auto">{mine.length} started · {done} finished</span>
                </div>
              )
            })}
          </div>
        )}
      </section>

    </div>
  )
}
