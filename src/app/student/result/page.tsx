import type { Metadata } from 'next'
import Link from 'next/link'
import { after } from 'next/server'
import { requireRole } from '@/lib/auth/current-profile'
import { latestResultRow, loadStudentResult, markResultViewed } from '@/lib/trial/result-server'
import { ResultActions } from '@/components/student/result-actions'

export const metadata: Metadata = { title: 'Результат пробного уроку — EnGlobal' }
export const dynamic = 'force-dynamic'

// Stage 4б: the result after the trial lesson, for the student (Ukrainian).
export default async function StudentResultPage() {
  const profile = await requireRole(r => r === 'student', '/start/login')
  const [result, row] = await Promise.all([loadStudentResult(profile.user.id), latestResultRow(profile.user.id)])
  if (row) after(() => markResultViewed(row.id, row.views, row.first_viewed_at))

  if (!result) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-slate-800">Результат пробного уроку</h1>
        <p className="text-slate-600 bg-white rounded-3xl border border-slate-200 p-6">
          Результату ще немає. Після пробного уроку викладач надішле його сюди, а ми повідомимо вас листом.
        </p>
        <Link href="/student" className="text-violet-600 hover:underline">← До кабінету</Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/student" className="text-sm text-slate-500 hover:text-slate-800">← До кабінету</Link>
        <h1 className="text-2xl font-bold text-slate-800 mt-2">Результат пробного уроку</h1>
        <p className="text-slate-500 mt-1">
          Підготував ваш викладач {new Date(result.sentAt).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}.
        </p>
      </div>

      {result.level && (
        <section className="rounded-3xl bg-gradient-to-br from-violet-600 to-indigo-700 text-white p-6">
          <p className="text-sm text-violet-100">Ваш рівень зараз</p>
          <p className="text-5xl font-extrabold mt-1">{result.level}</p>
          <Link href="/student/map" className="inline-block mt-4 text-sm font-medium underline underline-offset-4 text-white/90 hover:text-white">
            Відкрити мою карту
          </Link>
        </section>
      )}

      {result.gaps.length > 0 && (
        <section className="rounded-3xl bg-white border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-semibold text-slate-800">Що варто підтягнути насамперед</h2>
          <ol className="space-y-3">
            {result.gaps.map((g, i) => (
              <li key={g.code} className="flex gap-3">
                <span className="shrink-0 w-7 h-7 rounded-full bg-amber-100 text-amber-800 font-bold text-sm flex items-center justify-center">{i + 1}</span>
                <div>
                  <p className="font-medium text-slate-800">{g.name}</p>
                  {g.skill && <p className="text-sm text-slate-500">Щоб упевнено {g.skill}.</p>}
                </div>
              </li>
            ))}
          </ol>
          {!result.level && <Link href="/student/map" className="inline-block text-sm text-violet-600 hover:underline">Відкрити мою карту</Link>}
        </section>
      )}

      {(result.program || result.pkg) && (
        <section className="grid gap-4 sm:grid-cols-2">
          {result.program && (
            <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">Рекомендована програма</p>
              <h3 className="text-lg font-semibold text-slate-800">{result.program.title}</h3>
              {result.program.lessonCount > 0 && <p className="text-sm text-slate-500">{result.program.lessonCount} уроків</p>}
              {result.program.description && <p className="text-sm text-slate-600 whitespace-pre-line">{result.program.description}</p>}
            </div>
          )}
          {result.pkg && (
            <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">Пакет</p>
              <h3 className="text-lg font-semibold text-slate-800">{result.pkg.name}</h3>
              <p className="text-sm text-slate-600">
                {result.pkg.lessons ? `${result.pkg.lessons} уроків` : null}
                {result.pkg.lessons && result.pkg.price ? ' · ' : null}
                {result.pkg.price && <b className="text-slate-800">{result.pkg.price}</b>}
              </p>
              {result.pkg.description && <p className="text-sm text-slate-600 whitespace-pre-line">{result.pkg.description}</p>}
            </div>
          )}
        </section>
      )}

      <section className="rounded-3xl bg-white border border-slate-200 p-6 space-y-3">
        <h2 className="text-lg font-semibold text-slate-800">Продовжимо?</h2>
        <p className="text-sm text-slate-500">Запишіться на навчання або попросіть дзвінок, якщо хочете спершу поставити питання.</p>
        <ResultActions resultId={result.id} initial={result.response} />
      </section>
    </div>
  )
}
