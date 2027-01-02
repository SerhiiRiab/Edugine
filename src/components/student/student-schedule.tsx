import { CalendarDays, Repeat, Sparkles } from 'lucide-react'
import { MoveRequestButton } from '@/components/schedule/move-request-button'
import type { MoveStatus } from '@/lib/schedule/move-requests-core'
import { WEEKDAYS_UK, WEEKDAYS_UK_LONG, isOneOff, kyivDate, weekdayOf, type Slot } from '@/lib/schedule/core'

// The student's timetable (146), Ukrainian: «Щотижня» (the weekly slots)
// and the lessons of the next two weeks, the trial lesson included.

export interface StudentScheduleItem { key: string; start: string; end: string; trial: boolean; group: string | null; cancelled?: boolean
  /** 15є: the timetable lesson (not a trial), for «Попросити перенести». */
  slotId?: string; date?: string; moveStatus?: MoveStatus | null }

const time = (iso: string) => new Date(iso).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })

export function StudentSchedule({ weekly, items }: { weekly: (Slot & { group: string | null })[]; items: StudentScheduleItem[] }) {
  const today = kyivDate(new Date())
  const tomorrow = kyivDate(new Date(Date.now() + 86400000))
  const dayLabel = (iso: string) => {
    const d = kyivDate(new Date(iso))
    if (d === today) return 'Сьогодні'
    if (d === tomorrow) return 'Завтра'
    const w = WEEKDAYS_UK_LONG[weekdayOf(d) - 1]
    return `${w[0].toUpperCase()}${w.slice(1)}, ${new Date(`${d}T12:00:00Z`).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}`
  }
  const regular = weekly.filter(s => !isOneOff(s)).sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime))
  return (
    <section id="schedule" className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm space-y-4">
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-100 text-brand-700"><CalendarDays className="w-5 h-5" /></span>
        <h2 className="text-lg font-bold text-slate-900">Розклад</h2>
      </div>
      {regular.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="inline-flex items-center gap-1 text-slate-500"><Repeat className="w-3.5 h-3.5" />Щотижня:</span>
          {regular.map(s => (
            <span key={s.id} className="rounded-full bg-brand-50 px-2.5 py-1 font-medium text-brand-800 ring-1 ring-brand-100">
              {WEEKDAYS_UK[s.weekday - 1]} {s.startTime}–{s.endTime}{s.group ? ` · ${s.group}` : ''}
            </span>
          ))}
        </div>
      )}
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">Найближчими двома тижнями уроків немає.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map(i => (
            <li key={i.key} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2.5">
              <span className="w-40 shrink-0 text-sm text-slate-500">{dayLabel(i.start)}</span>
              {i.cancelled ? (
                <span className="text-sm text-slate-500"><span className="tabular-nums line-through decoration-slate-300">{time(i.start)}–{time(i.end)}</span> · <span className="font-medium text-slate-600">Перенесено</span></span>
              ) : (
                <span className="font-semibold tabular-nums text-slate-900">{time(i.start)}–{time(i.end)}</span>
              )}
              {i.trial
                ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800"><Sparkles className="w-3 h-3" />Пробний урок</span>
                : i.group && <span className="truncate text-sm text-slate-500">{i.group}</span>}
              {!i.trial && !i.cancelled && i.slotId && i.date && (
                <span className="ml-auto"><MoveRequestButton slotId={i.slotId} date={i.date} status={i.moveStatus} lang="uk" /></span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-slate-400">Час київський. Кнопка «Увійти на урок» з’явиться на головній, щойно викладач почне урок.</p>
    </section>
  )
}
