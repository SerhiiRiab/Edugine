import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth/current-profile'
import { homeworkReaches, loadHomework, loadHomeworkReview } from '@/lib/homework/server'
import { scorePercent } from '@/lib/homework/core'
import { dueLabel } from '@/lib/homework/labels'
import { HomeworkReview } from '@/components/homework-review'
import { StartHomeworkButton } from '@/components/student/start-homework-button'
import { HomeworkRetake } from '@/components/student/homework-retake'
import { TopicCheckButton } from '@/components/student/topic-check-button'
import { mistakeActivities } from '@/lib/homework/attempts'
import { topicChecksFor } from '@/lib/homework/topic-checks'

export const metadata: Metadata = { title: 'Домашнє — EnGlobal' }
export const dynamic = 'force-dynamic'

// One homework: start / continue, or after finishing the score and the
// correct answers (never before: the answers stay on the server).
export default async function StudentHomeworkPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ attempt?: string }> }) {
  const profile = await requireRole(r => r === 'student', '/start/login')
  const { id } = await params
  const asked = Number((await searchParams).attempt) || undefined
  const hw = await loadHomework(id)
  if (!hw || !(await homeworkReaches(hw, profile.user.id))) notFound()
  const review = await loadHomeworkReview(id, profile.user.id, asked)
  if (!review) notFound()
  const first = review.attempts[0]
  const firstState = first?.state ?? 'new'
  const due = dueLabel(hw.dueAt, firstState)

  if (firstState !== 'done') {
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
                <p className="text-sm text-slate-500">Вправи можна робити в будь-якому порядку («Вправи» вгорі), а «Пауза» збереже все, щоб продовжити пізніше. Правильні відповіді покажемо після завершення.</p>
                <StartHomeworkButton id={id} started={firstState === 'started'} />
              </>}
        </section>
      </div>
    )
  }

  const score = scorePercent(first.correct, first.total) ?? 0
  const latestDone = [...review.attempts].reverse().find(a => a.state === 'done')
  const open = review.attempts.find(a => a.state !== 'done')
  // Mistakes of the latest finished attempt: what «Лише вправи з помилками» repeats.
  const latestReview = latestDone && latestDone.attempt !== review.attempt
    ? await loadHomeworkReview(id, profile.user.id, latestDone.attempt)
    : review
  const mistakeCount = mistakeActivities(latestReview?.activities ?? []).length
  const checks = hw.cancelled ? [] : await topicChecksFor(profile.user.id,
    review.activities.filter(a => a.items.some(i => i.ok !== true) && a.cluster).map(a => a.cluster!))
  const shown = review.attempts.find(a => a.attempt === review.attempt)

  return (
    <div className="space-y-5">
      <Link href="/student/homework" className="text-violet-600 hover:underline text-sm">← Усе домашнє</Link>
      <section className="rounded-3xl bg-gradient-to-br from-violet-600 to-indigo-700 text-white p-6 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-violet-200">Домашнє зроблено</p>
          <h1 className="text-2xl font-bold mt-1">{hw.lessonTitle}</h1>
          <p className="text-4xl font-bold mt-3 tabular-nums">{score}%</p>
          <p className="text-violet-100 text-sm">Правильно {first.correct} з {first.total} з першої спроби. Викладач бачить ваш результат і всі спроби.</p>
        </div>
        {review.attempts.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {review.attempts.map(a => (
              <Link key={a.attempt} href={`/student/homework/${id}?attempt=${a.attempt}`} scroll={false}
                className={`rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors ${a.attempt === review.attempt ? 'bg-white text-violet-700' : 'bg-white/15 hover:bg-white/25'}`}>
                {a.label}{a.state === 'done' ? ` · ${a.score ?? 0}%` : ' · не завершено'}
              </Link>
            ))}
          </div>
        )}
        {!hw.cancelled && (
          <div className="space-y-2 pt-1">
            <HomeworkRetake id={id} mistakes={mistakeCount} openAttempt={open?.attempt ?? null} />
            <p className="text-xs text-violet-100">Повтор того самого дня — це тренування. Якщо пройдете ще раз завтра чи пізніше, результат оновить вашу карту.</p>
          </div>
        )}
      </section>

      {checks.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
          <h2 className="font-semibold text-slate-800">Перевірити тему новими завданнями</h2>
          <p className="text-sm text-slate-600">Тут були помилки. Кілька коротких завдань, яких ви ще не бачили, покажуть, чи тему вже засвоєно, і карта оновиться.</p>
          <div className="flex flex-wrap gap-2">
            {checks.map(c => <TopicCheckButton key={c.code} code={c.code} name={c.name} />)}
          </div>
        </section>
      )}

      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-800">Ваші відповіді{review.attempts.length > 1 && shown ? ` · ${shown.label.toLowerCase()}` : ''}</h2>
        {shown && review.attempts.length > 1 && shown.state === 'done' && <span className="text-sm text-slate-500 tabular-nums">{review.correct} з {review.total}</span>}
      </div>
      {review.state === 'done'
        ? <HomeworkReview activities={review.activities} />
        : <p className="text-sm text-slate-500">Цю спробу ще не завершено: відповіді з'являться після завершення.</p>}
    </div>
  )
}
