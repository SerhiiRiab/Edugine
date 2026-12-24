import { requireRole } from '@/lib/auth/current-profile'
import { createAdminClient } from '@/lib/supabase/admin'
import { canUseSchoolCabinet, canManageSchoolTutors, toRole, assignableRoles, cleanGoals, type Role } from '@/lib/auth/roles'
import { UsersTable, type SchoolUserRow } from './users-table'
import { TrialRequestsTable } from './trial-requests-table'
import { TrialResultsTable } from './trial-results-table'
import { loadSchoolResults } from '@/lib/trial/result-server'
import { loadTrialRequests } from '@/lib/trial/server'
import { staffList } from '@/lib/tutor/access'
import { loadStudentFunnel } from '@/lib/analytics/student-funnel'
import { StudentFunnel } from './student-funnel'

const PERIODS = [7, 30, 0] as const

export default async function SchoolHomePage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const daysParam = Number((await searchParams).days ?? 30)
  const days = (PERIODS as readonly number[]).includes(daysParam) ? daysParam : 30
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
  const [trials, { data: clusterRows }, funnel, results] = await Promise.all([
    loadTrialRequests(),
    admin.from('map_clusters').select('code, name'),
    loadStudentFunnel(days || null),
    loadSchoolResults(),
  ])
  const waiting = (results ?? []).filter(r => r.stage === 'call' || r.stage === 'enroll').length
  const staff = await staffList((trials ?? []).map(t => t.tutorId))
  const clusterNames = Object.fromEntries((clusterRows ?? []).map(c => [c.code, c.name]))
  const newTrials = (trials ?? []).filter(t => t.status === 'new').length

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-800">
          Trial lesson requests
          {newTrials > 0 && <span className="ml-2 align-middle text-xs font-semibold px-2 py-0.5 rounded-full bg-violet-600 text-white">{newTrials} new</span>}
        </h2>
        {trials === null ? (
          <p className="text-sm text-slate-500">Not available yet: apply migrations 091_trial_requests.sql and 093_trial_tutor.sql in Supabase.</p>
        ) : (
          <TrialRequestsTable rows={trials} clusterNames={clusterNames} staff={staff} />
        )}
      </section>

      {results !== null && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-800">
            Trial lesson results
            {waiting > 0 && <span className="ml-2 align-middle text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-600 text-white">{waiting} waiting</span>}
          </h2>
          <p className="text-sm text-slate-500">Who opened their result and what they pressed: «Wants a call» — call them; «Wants to enroll» — arrange the schedule. Then mark it handled.</p>
          <TrialResultsTable rows={results} />
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-800">Student funnel</h2>
          <div className="flex gap-1 text-sm">
            {PERIODS.map(p => (
              <a
                key={p}
                href={`/school?days=${p}`}
                className={`px-2.5 py-1 rounded-lg ${p === days ? 'bg-violet-600 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
              >
                {p ? `${p} days` : 'All time'}
              </a>
            ))}
          </div>
        </div>
        {funnel === null ? (
          <p className="text-sm text-slate-500">Not available yet: apply migration 092_student_funnel_events.sql in Supabase.</p>
        ) : (
          <StudentFunnel steps={funnel} />
        )}
        <p className="text-xs text-slate-400">Distinct people per step (test link: by browser). Our own accounts flagged exclude_from_analytics are not counted.</p>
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

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Users</h2>
          <p className="text-slate-500 text-sm mt-1">
            Students, tutors and coordinators. Student maps and answers will appear here in the next stages.
          </p>
        </div>
        {error ? (
          <p className="text-sm text-red-600">Could not load users: {error.message}</p>
        ) : (
          <UsersTable rows={rows} canMarkSchoolTutors={canManageSchoolTutors(me.role)} />
        )}
      </section>
    </div>
  )
}
