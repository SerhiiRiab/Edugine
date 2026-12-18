import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups, canUseSchoolCabinet } from '@/lib/auth/roles'
import { loadMyGroups } from '@/lib/student-groups/server'
import { StudentGroupsManager } from '@/components/tutor/student-groups-manager'
import { assignedStudents } from '@/lib/tutor/access'
import { STATUS_LABELS_EN, isTrialStatus } from '@/lib/trial/types'

export const dynamic = 'force-dynamic'

// Stage 6: students a coordinator assigned to this tutor (trial_requests.tutor_id).
export default async function TutorStudentsPage() {
  const me = await getCurrentProfile()
  if (!me) redirect('/login')
  const showGroups = canManageStudentGroups(me.role)
  const [students, groups] = await Promise.all([
    assignedStudents(me.user.id),
    showGroups ? loadMyGroups(me.user.id) : Promise.resolve([]),
  ])

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Students</h1>
        <p className="text-sm text-slate-500 mt-1">
          Students whose trial lesson you teach. Open one to see their competency map and record the lesson.
          {canUseSchoolCabinet(me.role) && <> All students are in the <Link href="/school/students" className="text-violet-600 hover:underline">school cabinet</Link>.</>}
        </p>
      </div>
      {students.length === 0 ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">
          No students yet. A coordinator assigns you in a trial lesson request.
        </p>
      ) : (
        <ul className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {students.map(s => (
            <li key={s.studentId}>
              <Link href={`/tutor/students/${s.studentId}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-slate-50">
                <span className="font-medium text-slate-800 flex-1">{s.name ?? 'Student'}</span>
                <span className="text-xs text-slate-500">{isTrialStatus(s.status) ? STATUS_LABELS_EN[s.status] : s.status}</span>
                <span className="text-sm text-slate-600 w-48 text-right">
                  {s.scheduledAt ? new Date(s.scheduledAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {showGroups && <StudentGroupsManager groups={groups} />}
    </div>
  )
}
