'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { BookMarked, User, Users } from 'lucide-react'
import { assignScheduleProgram, setPlannedLesson } from '@/lib/actions/schedule'
import { MoveLesson } from '@/components/schedule/move-lesson'

// Coordinator (147): the program of each group / student in the timetable,
// and the lesson for a date of the next two weeks.

export interface PlanTargetRow { key: string; target: 'group' | 'student'; targetId: string; name: string; programId: string | null; progress: string | null }
export interface PlanDateRow { slotId: string; date: string; at: string; end: string; movedFrom?: string | null; later?: boolean; reason?: string | null; trial?: boolean; when: string; name: string; group: boolean; tutor: string | null; plannedId: string | null; programNext: string | null }
type Opt = { id: string; title: string; group?: string }

const select = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300'

export function SchedulePlans({ targets, dates, programs, lessons }: { targets: PlanTargetRow[]; dates: PlanDateRow[]; programs: Opt[]; lessons: Opt[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => { setError(null); start(async () => { const r = await fn(); if (!r.ok) setError(r.error ?? 'Could not save.'); else router.refresh() }) }
  const groups = [...new Set(lessons.map(l => l.group ?? ''))]

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
        <h2 className="font-semibold text-slate-800">Programs</h2>
        <p className="text-sm text-slate-500 mb-4">The program a group or student follows. The teacher sees its next lesson; a lesson counts once it happened, and the teacher can skip one.</p>
        {targets.length === 0 ? <p className="text-sm text-slate-400">Add lessons to the schedule first.</p> : (
          <div className="divide-y divide-slate-100">
            {targets.map(t => (
              <div key={t.key} className="flex flex-wrap items-center gap-3 py-3">
                <p className="flex min-w-48 flex-1 items-center gap-1.5 font-medium text-slate-800">
                  {t.target === 'group' ? <Users className="w-4 h-4 text-slate-400" /> : <User className="w-4 h-4 text-slate-400" />}{t.name}
                </p>
                <select disabled={pending} value={t.programId ?? ''} onChange={e => run(() => assignScheduleProgram(t.target, t.targetId, e.target.value || null))} className={`${select} w-72 max-w-full`}>
                  <option value="">No program</option>
                  {programs.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
                {t.progress && <p className="w-full text-xs text-slate-500 sm:w-auto"><BookMarked className="mr-1 inline w-3.5 h-3.5 text-indigo-500" />{t.progress}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
        <h2 className="font-semibold text-slate-800">Next two weeks</h2>
        <p className="text-sm text-slate-500 mb-4">Optional: pick the lesson for a date. Otherwise the teacher chooses (the program&apos;s next lesson is suggested).</p>
        {dates.length === 0 ? <p className="text-sm text-slate-400">No lessons in the next two weeks.</p> : (
          <div className="divide-y divide-slate-100">
            {dates.map(d => (
              <div key={`${d.slotId}-${d.date}`} className="flex flex-wrap items-center gap-3 py-3">
                <div className="w-40">
                  <p className={`text-sm font-semibold tabular-nums ${d.later ? 'text-slate-400' : 'text-violet-800'}`}>{d.later ? 'Moved, date later' : d.when}</p>
                  {d.later && <p className="text-[11px] text-slate-400">was {d.when}</p>}
                  {d.movedFrom && <p className="text-[11px] text-sky-700">moved from {d.movedFrom}</p>}
                  {d.reason && <p className="text-[11px] text-slate-400 truncate" title={d.reason}>{d.reason}</p>}
                </div>
                <div className="min-w-40 flex-1">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-slate-800">{d.group ? <Users className="w-3.5 h-3.5 text-slate-400" /> : <User className="w-3.5 h-3.5 text-slate-400" />}{d.name}</p>
                  <p className="text-xs text-slate-400">{d.tutor ?? 'No teacher'}{d.programNext && !d.plannedId ? ` · program: ${d.programNext}` : ''}</p>
                </div>
                {!d.trial && <MoveLesson slotId={d.slotId} date={d.date} start={d.at} end={d.end} changed={!!d.movedFrom || !!d.later} />}
                {d.trial ? (
                  <p className="w-72 max-w-full text-xs text-amber-800"><span className="mr-1 rounded-full bg-amber-100 px-2 py-0.5 font-semibold">Trial lesson</span>set in Trial lesson requests</p>
                ) : (
                <select disabled={pending} value={d.plannedId ?? ''} onChange={e => run(() => setPlannedLesson(d.slotId, d.date, e.target.value || null))} className={`${select} w-72 max-w-full`}>
                  <option value="">Teacher chooses</option>
                  {groups.map(g => <optgroup key={g} label={g}>{lessons.filter(l => (l.group ?? '') === g).map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</optgroup>)}
                </select>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
