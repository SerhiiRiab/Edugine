import { getCurrentProfile } from '@/lib/auth/current-profile'
import { loadStaffHomework } from '@/lib/homework/server'
import { HomeworkList } from './homework-list'

/** «Homework» on the staff student pages (access already checked: the
 *  student's tutors and coordinators / admins may remove). Per lesson since
 *  144: each lesson's homework comes by itself after the live lesson. */
export async function StudentHomeworkSection({ studentId }: { studentId: string; studentName?: string }) {
  const me = await getCurrentProfile()
  if (!me) return null
  const list = await loadStaffHomework({ studentId })
  if (list === null) return null
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div>
        <h2 className="font-semibold text-slate-800">Homework</h2>
        <p className="text-xs text-slate-500 mt-0.5">Each lesson’s homework arrives by itself after the live lesson. Remove one if the lesson wasn’t finished.</p>
      </div>
      {list.length === 0
        ? <p className="text-sm text-slate-400">No homework yet.</p>
        : <HomeworkList items={list} meId={me.user.id} canCancelAll showBy={false} />}
    </section>
  )
}
