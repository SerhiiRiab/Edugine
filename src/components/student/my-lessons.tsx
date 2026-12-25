import { formatWhenUk } from '@/lib/live-results/history-core'
import Link from 'next/link'
import type { StudentLessonView } from '@/lib/live-results/student'

// «Мої уроки»: the live lessons this student took part in (2c) or missed (145) — date, title,
// correct of total, and each activity inside <details> (no client JS).

function ratio(correct: number | null, total: number | null): string {
  return total ? `${correct ?? 0} з ${total}` : ''
}

function HomeworkLink({ l }: { l: StudentLessonView }) {
  if (!l.homework) return null
  return (
    <>
      {' · '}
      <Link href={`/student/homework/${l.homework.id}`} className={l.homework.state === 'done' ? 'text-emerald-700 hover:underline' : 'font-medium text-amber-700 hover:underline'}>
        {l.homework.state === 'done'
          ? `Домашнє виконано${l.homework.score !== null ? ` · ${l.homework.score}%` : ''}`
          : l.homework.state === 'started' ? 'Домашнє: продовжити →' : 'Домашнє: зробити →'}
      </Link>
    </>
  )
}

export function MyLessonsList({ lessons }: { lessons: StudentLessonView[] }) {
  return (
    <ul className="divide-y divide-slate-100">
      {lessons.map((l) => l.missed ? (
        <li key={l.sessionId} className="py-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="font-medium text-slate-800 truncate">{l.title}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {formatWhenUk(l.at)}
              {' · '}<Link href={`/student/lessons/${l.sessionId}`} className="text-violet-700 hover:underline">Матеріали уроку</Link>
              <HomeworkLink l={l} />
            </p>
          </div>
          <span className="shrink-0 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg px-2.5 py-1">Пропущено</span>
        </li>
      ) : (
        <li key={l.sessionId}>
          <details className="group py-3">
            <summary className="flex items-center gap-3 cursor-pointer list-none">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-800 truncate">{l.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {formatWhenUk(l.at)}
                  {(l.times ?? 1) > 1 && ` · проходили ${l.times} ${(l.times ?? 0) % 10 >= 2 && (l.times ?? 0) % 10 <= 4 && ((l.times ?? 0) % 100 < 12 || (l.times ?? 0) % 100 > 14) ? "рази" : "разів"}`}
                  {l.lessonId && <>{' · '}<Link href={`/student/lessons/${l.sessionId}`} className="text-violet-700 hover:underline">Матеріали уроку</Link></>}
                  <HomeworkLink l={l} />
                </p>
              </div>
              {l.total > 0 && (
                <span className="shrink-0 text-sm font-semibold text-violet-700 bg-violet-50 rounded-lg px-2.5 py-1">
                  {ratio(l.correct, l.total)}
                </span>
              )}
              <span className="shrink-0 text-slate-400 text-xs group-open:rotate-90 transition-transform">▶</span>
            </summary>
            <ul className="mt-2 ml-1 space-y-1 text-sm">
              {l.activities.map((a) => (
                <li key={a.index} className="flex gap-3 text-slate-600">
                  <span className="flex-1 min-w-0 truncate">{a.title || `Завдання ${a.index + 1}`}</span>
                  <span className="shrink-0 tabular-nums text-slate-500">
                    {ratio(a.correct, a.total) || 'пройдено'}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  )
}
