import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { loadAllGroups, loadTutorGroups } from '@/lib/student-groups/server'
import { assignedStudents } from '@/lib/tutor/access'
import { homeworkLessonOptions, loadStaffHomework } from '@/lib/homework/server'
import { AssignHomework, type TargetOption } from '@/components/tutor/assign-homework'
import { HomeworkList } from '@/components/tutor/homework-list'

export const dynamic = 'force-dynamic'

// Stage 5 (137): assign a lesson as homework to a group or a student; see who did it.
export default async function TutorHomeworkPage() {
  const me = await getCurrentProfile()
  if (!me) redirect('/login')
  const school = canManageStudentGroups(me.role)
  const [lessons, students, groups, list] = await Promise.all([
    homeworkLessonOptions(me),
    assignedStudents(me.user.id),
    school ? loadAllGroups() : loadTutorGroups(me.user.id),
    loadStaffHomework(school ? {} : { createdBy: me.user.id }),
  ])
  const targets: TargetOption[] = [
    ...groups.map(g => ({ kind: 'group' as const, id: g.id, name: `${g.name} (${g.members.length})` })),
    ...students.map(s => ({ kind: 'student' as const, id: s.studentId, name: s.name ?? 'Student' })),
  ]
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Homework</h1>
        <p className="text-sm text-slate-500 mt-1">
          Give a lesson as homework to a group or a student. They do it alone from their phone; you see who did it, their score and their answers. Results also count on their map.
          {school && ' Coordinators and admins see everyone’s homework here; a single student can also get homework from their page.'}
        </p>
      </div>
      {list === null ? (
        <p className="text-sm text-slate-500">Available once migration 137 has been run.</p>
      ) : (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold text-slate-800 mb-3">Assign homework</h2>
            {targets.length === 0
              ? <p className="text-sm text-slate-500">No students or groups yet.</p>
              : <AssignHomework lessons={lessons} targets={targets} />}
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-800">{school ? 'All homework' : 'Homework you set'}</h2>
            <HomeworkList items={list} meId={me.user.id} canCancelAll={school} showBy={school} />
          </section>
        </>
      )}
    </div>
  )
}
