import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { canTeachStudent } from '@/lib/tutor/access'
import { homeworkReaches, loadHomework, loadHomeworkReview } from '@/lib/homework/server'
import { studentNames } from '@/lib/student-groups/server'
import { HomeworkReview } from '@/components/homework-review'
import { scorePercent } from '@/lib/homework/core'

export const dynamic = 'force-dynamic'

// One student's answers in a homework (staff: who set it, the student's tutors, coordinators / admins).
export default async function HomeworkAnswersPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ student?: string }> }) {
  const me = await getCurrentProfile()
  if (!me) redirect('/login')
  const { id } = await params
  const { student } = await searchParams
  const hw = await loadHomework(id)
  if (!hw || !student || !(await homeworkReaches(hw, student))) notFound()
  if (hw.createdBy !== me.user.id && !canManageStudentGroups(me.role) && !(await canTeachStudent(me, student))) notFound()
  const [review, names] = await Promise.all([loadHomeworkReview(id, student), studentNames([student])])
  if (!review) notFound()
  const score = scorePercent(review.correct, review.total)
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
      <Link href={`/tutor/students/${student}`} className="text-sm text-violet-700 hover:underline">← Student</Link>
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{hw.lessonTitle}</h1>
        <p className="text-sm text-slate-500 mt-1">
          <Link href={`/tutor/students/${student}`} className="text-violet-700 hover:underline">{names.get(student)?.name ?? 'Student'}</Link>
          {review.state === 'done' ? ` · ${score ?? 0}% (${review.correct} of ${review.total})` : review.state === 'started' ? ' · in progress' : ' · not started'}
        </p>
      </div>
      {review.state === 'done' ? <HomeworkReview activities={review.activities} /> : <p className="text-sm text-slate-500">Answers appear here once the student finishes.</p>}
    </div>
  )
}
