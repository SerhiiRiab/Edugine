import Link from 'next/link'
import { CalendarDays } from 'lucide-react'
import { WEEKDAYS_UK_LONG, kyivDate, weekdayOf, type Occurrence } from '@/lib/schedule/core'

// The student's next timetable lesson (146), Ukrainian. «Увійти на урок»
// comes from LiveLessons once the teacher starts it.
export function NextScheduledLesson({ next, soon }: { next: Occurrence; soon: boolean }) {
  const time = (iso: string) => new Date(iso).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })
  const today = kyivDate(new Date())
  const tomorrow = kyivDate(new Date(Date.now() + 86400000))
  const day = next.date === today ? 'сьогодні' : next.date === tomorrow ? 'завтра' : `${WEEKDAYS_UK_LONG[weekdayOf(next.date) - 1]}, ${new Date(`${next.date}T12:00:00Z`).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}`
  return (
    <Link href="/student/lessons#schedule" className="flex items-center gap-4 rounded-3xl bg-white/80 p-4 ring-1 ring-violet-200 shadow-sm backdrop-blur hover:ring-violet-300">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-violet-700"><CalendarDays className="w-5 h-5" /></span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">Наступний урок</p>
        <p className="font-semibold text-slate-900">{day}, {time(next.start)}–{time(next.end)}</p>
        {next.movedFrom && <p className="text-xs text-sky-700">Урок перенесено на цей час</p>}
        {soon && <p className="text-xs text-emerald-700 mt-0.5">Скоро початок — кнопка «Увійти на урок» з’явиться, щойно викладач почне.</p>}
      </div>
      <span className="ml-auto shrink-0 text-sm font-semibold text-violet-700">Розклад →</span>
    </Link>
  )
}
