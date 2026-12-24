import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth/current-profile'
import { homeworkReaches, loadHomework, loadHomeworkReview } from '@/lib/homework/server'
import { scorePercent } from '@/lib/homework/core'
import { dueLabel } from '@/lib/homework/labels'
import { HomeworkReview } from '@/components/homework-review'
import { StartHomeworkButton } from '@/components/student/start-homework-button'

export const metadata: Metadata = { title: 'Домашнє — EnGlobal' }
export const dynamic = 'force-dynamic'

// One homework: start / continue, or after finishing the score and the
// correct answers (never before: the answers stay on the server).
export default async function StudentHomeworkPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireRole(r => r === 'student', '/start/login')
  const { id } = await params
  const hw = await loadHomework(id)
  if (!hw || !(await homeworkReaches(hw, profile.user.id))) notFound()
  const review = await loadHomeworkReview(id, profile.user.id)
  if (!review) notFound()
  const due = dueLabel(hw.dueAt, review.state)

  if (review.state !== 'done') {
    return (
      <div className="space-y-5">
        <Link href="/student/homework" className="text-violet-600 hover:underline text-sm">← Усе домашнє</Link>
        <section className="bg-white rounded-3xl border border-violet-200 p-6 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-violet-500">Домашнє</p>
          <h1 className="text-2xl font-bold text-slate-800">{hw.lessonTitle}</h1>
          {due && <p className={`text-sm ${due.startsWith('Термін') ? 'text-rose-600' : 'text-slate-500'}`}>{due}</p>}
          {hw.note && <p className="text-slate-700 bg-violet-50 rounded-xl px-4 py-3 text-sm">Від викладача: {hw.note}</p>}
          {hw.cancelled
            ? <p className="text-sm text-slate-500">Викладач скасував це домашнє.</p>
            : <>
                <p className="text-sm text-slate-500">Відповіді зберігаються одразу, можна зробити паузу й продовжити пізніше. Правильні відповіді покажемо після завершення.</p>
                <StartHomeworkButton id={id} started={review.state === 'started'} />
              </>}
        </section>
      </div>
    )
  }

  const score = scorePercent(review.correct, review.total) ?? 0
  return (
    <div className="space-y-5">
      <Link href="/student/homework" className="text-violet-600 hover:underline text-sm">← Усе домашнє</Link>
      <section className="rounded-3xl bg-gradient-to-br from-violet-600 to-indigo-700 text-white p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-violet-200">Домашнє зроблено</p>
        <h1 className="text-2xl font-bold mt-1">{hw.lessonTitle}</h1>
        <p className="text-4xl font-bold mt-3 tabular-nums">{score}%</p>
        <p className="text-violet-100 text-sm">Правильно {review.correct} з {review.total}. Викладач бачить ваш результат.</p>
      </section>
      <h2 className="text-lg font-semibold text-slate-800">Ваші відповіді</h2>
      <HomeworkReview activities={review.activities} />
    </div>
  )
}
