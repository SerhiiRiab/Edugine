import { getCurrentProfile } from '@/lib/auth/current-profile'
import { loadStaffHomework } from '@/lib/homework/server'
import { loadMissedLessons } from '@/lib/live-results/attendance'
import { createAdminClient } from '@/lib/supabase/admin'
import { HomeworkList } from './homework-list'

/** «Homework» on the staff student pages (access already checked: the
 *  student's tutors and coordinators / admins may remove). Per lesson since
 *  144: each lesson's homework comes by itself after the live lesson. */
export async function StudentHomeworkSection({ studentId }: { studentId: string; studentName?: string }) {
  const me = await getCurrentProfile()
  if (!me) return null
  const [list, missed] = await Promise.all([loadStaffHomework({ studentId }), loadMissedLessons(studentId)])
  if (list === null) return null
  const missedIds = [...new Set((missed ?? []).map(m => m.lessonId))]
  const { data: titles } = missedIds.length ? await createAdminClient().from('lessons').select('id, title').in('id', missedIds) : { data: [] }
  const titleOf = new Map((titles ?? []).map(t => [t.id as string, t.title as string]))
  const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/Kyiv' })
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div>
        <h2 className="font-semibold text-slate-800">Homework</h2>
        <p className="text-xs text-slate-500 mt-0.5">Each lesson’s homework arrives by itself after the live lesson — also for invited students who missed it. Remove one if the lesson wasn’t finished.</p>
      </div>
      {list.length === 0
        ? <p className="text-sm text-slate-400">No homework yet.</p>
        : <HomeworkList items={list} meId={me.user.id} canCancelAll showBy={false} />}
      {!!missed?.length && (
        <div>
          <h3 className="text-sm font-semibold text-slate-700">Missed live lessons</h3>
          <p className="text-xs text-slate-500">Invited but didn’t join. They still get the homework and see the lesson’s words and board.</p>
          <ul className="mt-1 text-sm text-slate-700 space-y-0.5">
            {missed.slice(0, 20).map(m => <li key={m.sessionId}>{fmt(m.at)} · {titleOf.get(m.lessonId) ?? 'Lesson'}</li>)}
          </ul>
        </div>
      )}
    </section>
  )
}
