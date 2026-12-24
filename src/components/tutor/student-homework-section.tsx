import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { homeworkLessonOptions, loadStaffHomework } from '@/lib/homework/server'
import { AssignHomework } from './assign-homework'
import { HomeworkList } from './homework-list'

/** «Homework» on the staff student pages (access already checked). Hidden before 137. */
export async function StudentHomeworkSection({ studentId, studentName }: { studentId: string; studentName: string }) {
  const me = await getCurrentProfile()
  if (!me) return null
  const [list, lessons] = await Promise.all([loadStaffHomework({ studentId }), homeworkLessonOptions(me)])
  if (list === null) return null
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div>
        <h2 className="font-semibold text-slate-800">Homework</h2>
        <p className="text-xs text-slate-500 mt-0.5">Their own and their groups’ homework. All homework: «Homework» in the tutor menu.</p>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-medium text-violet-700">Assign homework to {studentName}</summary>
        <div className="pt-3"><AssignHomework lessons={lessons} fixed={{ kind: 'student', id: studentId, name: studentName }} /></div>
      </details>
      <HomeworkList items={list} meId={me.user.id} canCancelAll={canManageStudentGroups(me.role)} showBy />
    </section>
  )
}
