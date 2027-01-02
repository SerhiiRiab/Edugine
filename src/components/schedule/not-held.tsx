import { AlertTriangle, User, Users } from 'lucide-react'
import { MoveLesson } from './move-lesson'

// «Didn't take place» (owner, 2026-12-25): timetable lessons of the last
// 7 days, not marked «Перенесено», where no student of theirs had a live
// result. Only the coordinator can mark one «Moved» afterwards (the teacher
// can't hide it); a make-up = a one-off lesson.

export interface NotHeldRow { slotId: string; date: string; when: string; name: string; group: boolean; tutor: string | null }

export function NotHeld({ rows, staff, collapse = false }: { rows: NotHeldRow[]; staff: boolean; collapse?: boolean }) {
  if (!rows.length) return null
  return (
    <section className="rounded-3xl bg-amber-50/70 p-5 ring-1 ring-amber-200">
      <h2 className="flex items-center gap-2 font-semibold text-amber-900"><AlertTriangle className="w-4 h-4" />{staff ? 'Не відбулися' : 'Didn’t take place'}<span className="rounded-full bg-amber-200/70 px-2 py-0.5 text-xs">{rows.length}</span></h2>
      <p className="mt-0.5 text-sm text-amber-800/80">
        {staff
          ? 'Уроки за останні 7 днів, де ніхто зі студентів не мав результатів живого уроку. Уточніть у викладача; позначте «Перенесено» або додайте разовий урок на відпрацювання.'
          : 'Your lessons of the last 7 days with no live lesson. The school sees this list.'}
      </p>
      <ul className="mt-3 divide-y divide-amber-200/70">
        {(collapse ? rows.slice(0, 5) : rows).map(r => (
          <li key={`${r.slotId}-${r.date}`} className="flex flex-wrap items-center gap-3 py-2.5">
            <span className="w-40 text-sm font-semibold tabular-nums text-amber-900">{r.when}</span>
            <span className="min-w-40 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-medium text-slate-800">{r.group ? <Users className="w-3.5 h-3.5 text-slate-400" /> : <User className="w-3.5 h-3.5 text-slate-400" />}{r.name}</span>
              {staff && <span className="block text-xs text-slate-500">{r.tutor ?? 'Без викладача'}</span>}
            </span>
            {staff && <MoveLesson slotId={r.slotId} date={r.date} moved={false} lang="uk" />}
          </li>
        ))}
      </ul>
      {collapse && rows.length > 5 && (
        <details className="group">
          <summary className="mt-1 cursor-pointer list-none text-sm font-semibold text-amber-900 hover:underline group-open:hidden">Показати ще {rows.length - 5}</summary>
          <ul className="divide-y divide-amber-200/70 border-t border-amber-200/70">
            {rows.slice(5).map(r => (
          <li key={`${r.slotId}-${r.date}`} className="flex flex-wrap items-center gap-3 py-2.5">
            <span className="w-40 text-sm font-semibold tabular-nums text-amber-900">{r.when}</span>
            <span className="min-w-40 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-medium text-slate-800">{r.group ? <Users className="w-3.5 h-3.5 text-slate-400" /> : <User className="w-3.5 h-3.5 text-slate-400" />}{r.name}</span>
              {staff && <span className="block text-xs text-slate-500">{r.tutor ?? 'Без викладача'}</span>}
            </span>
            {staff && <MoveLesson slotId={r.slotId} date={r.date} moved={false} lang="uk" />}
          </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
