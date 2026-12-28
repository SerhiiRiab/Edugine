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
export default async function HomeworkAnswersPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ student?: string; attempt?: string }> }) {
  const me = await getCurrentProfile()
  if (!me) redirect('/login')
  const { id } = await params
  const { student, attempt } = await searchParams
  const hw = await loadHomework(id)
  if (!hw || !student || !(await homeworkReaches(hw, student))) notFound()
  if (hw.createdBy !== me.user.id && !canManageStudentGroups(me.role) && !(await canTeachStudent(me, student))) notFound()
  const [review, names] = await Promise.all([loadHomeworkReview(id, student, Number(attempt) || undefined), studentNames([student])])
  if (!review) notFound()
  const first = review.attempts[0]
  const score = first ? scorePercent(first.correct, first.total) : null
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
      <Link href={`/tutor/students/${student}`} className="text-sm text-violet-700 hover:underline">← Student</Link>
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{hw.lessonTitle}</h1>
        <p className="text-sm text-slate-500 mt-1">
          <Link href={`/tutor/students/${student}`} className="text-violet-700 hover:underline">{names.get(student)?.name ?? 'Student'}</Link>
          {first?.state === 'done' ? ` · ${score ?? 0}% (${first.correct} of ${first.total}), first attempt` : first?.state === 'started' ? ' · in progress' : ' · not started'}
        </p>
      </div>
      {review.attempts.length > 1 && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-2">
            {review.attempts.map(a => (
              <Link key={a.attempt} href={`/tutor/homework/${id}?student=${student}&attempt=${a.attempt}`} scroll={false}
                className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${a.attempt === review.attempt ? 'border-violet-500 bg-violet-50 text-violet-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                Attempt {a.attempt}{a.attempt > 1 && a.label.includes('помилками') ? ' (mistakes only)' : ''}
                {a.state === 'done' ? ` · ${a.score ?? 0}%` : ' · in progress'}
                {a.counted === false ? ' · practice' : ''}
              </Link>
            ))}
          </div>
          <p className="text-xs text-slate-400">The first attempt is the result. A retake on another day also moves the student&apos;s map; a same-day retake is practice only.</p>
        </div>
      )}
      {review.state === 'done' ? <HomeworkReview activities={review.activities} /> : <p className="text-sm text-slate-500">Answers appear here once the student finishes.</p>}
    </div>
  )
}
