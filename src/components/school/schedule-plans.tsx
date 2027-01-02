'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { BookMarked, ChevronRight, Pause, Play, User, Users } from 'lucide-react'
import { assignScheduleProgram, setPlannedLesson, setSchedulePaused } from '@/lib/actions/schedule'
import { MoveLesson } from '@/components/schedule/move-lesson'
import { DatePicker } from '@/components/ui/date-time-picker'
import { kyivDate } from '@/lib/schedule/core'

// Coordinator (147): the program of each group / student in the timetable,
// and the lesson for a date of the next two weeks.

export interface PlanTargetRow { key: string; target: 'group' | 'student'; targetId: string; name: string; programId: string | null; progress: string | null; paused: boolean; pausedUntil: string | null }
export interface PlanDateRow { slotId: string; date: string; at: string; end: string; moved?: boolean; trial?: boolean; when: string; name: string; group: boolean; tutor: string | null; plannedId: string | null; programNext: string | null }
type Opt = { id: string; title: string; group?: string }

const select = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300'

export function SchedulePlans({ part, targets, dates, programs, lessons }: { part: 'days' | 'groups'; targets: PlanTargetRow[]; dates: PlanDateRow[]; programs: Opt[]; lessons: Opt[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => { setError(null); start(async () => { const r = await fn(); if (!r.ok) setError(r.error ?? 'Could not save.'); else router.refresh() }) }
  const groups = [...new Set(lessons.map(l => l.group ?? ''))]

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {part === 'groups' && <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
        <h2 className="font-semibold text-slate-800">Groups and students</h2>
        <p className="text-sm text-slate-500 mb-4">The program each follows (the teacher sees its next lesson; a lesson counts once it happened). «Pause» stops their lessons — until you resume or until a date; nothing shows in the schedules and nothing counts as missed.</p>
        {targets.length === 0 ? <p className="text-sm text-slate-400">Add lessons to the schedule first.</p> : (
          <div className="divide-y divide-slate-100">
            {targets.map(t => (
              <div key={t.key} className="flex flex-wrap items-center gap-3 py-3">
                <p className="flex min-w-48 flex-1 items-center gap-1.5 font-medium text-slate-800">
                  {t.target === 'group' ? <Users className="w-4 h-4 text-slate-400" /> : <User className="w-4 h-4 text-slate-400" />}{t.name}
                  {t.paused && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">{t.pausedUntil ? `Paused till ${new Date(`${t.pausedUntil}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Paused'}</span>}
                </p>
                <PauseControl paused={t.paused} disabled={pending} onPause={until => run(() => setSchedulePaused(t.target, t.targetId, true, until))} onResume={() => run(() => setSchedulePaused(t.target, t.targetId, false))} />
                <select disabled={pending} value={t.programId ?? ''} onChange={e => run(() => assignScheduleProgram(t.target, t.targetId, e.target.value || null))} className={`${select} w-72 max-w-full`}>
                  <option value="">No program</option>
                  {programs.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
                {t.progress && <p className="w-full text-xs text-slate-500 sm:w-auto"><BookMarked className="mr-1 inline w-3.5 h-3.5 text-brand-500" />{t.progress}</p>}
              </div>
            ))}
          </div>
        )}
      </section>}

      {part === 'days' && <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
        <h2 className="font-semibold text-slate-800">Next two weeks</h2>
        <p className="text-sm text-slate-500 mb-4">Optional: pick the lesson for a date. Otherwise the teacher chooses (the program&apos;s next lesson is suggested).</p>
        {dates.length === 0 ? <p className="text-sm text-slate-400">No lessons in the next two weeks.</p> : (
          <div className="space-y-2">
            {byDay(dates).map(([day, rows], i) => (
              <details key={day} open={i < 2} className="group rounded-2xl ring-1 ring-slate-100 open:ring-slate-200">
                <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-2.5 hover:bg-slate-50">
                  <ChevronRight className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-90" />
                  <span className="flex-1 font-semibold text-slate-800">{day}</span>
                  <span className="text-xs text-slate-500">{rows.length} lesson{rows.length === 1 ? '' : 's'}</span>
                </summary>
                <div className="divide-y divide-slate-100 px-4 pb-1">
                  {rows.map(d => (
                  <div key={`${d.slotId}-${d.date}`} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="w-28">
                      <p className={`text-sm font-semibold tabular-nums ${d.moved ? 'text-slate-400 line-through' : 'text-brand-800'}`}>{new Date(d.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })}–{new Date(d.end).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })}</p>
                      {d.moved && <p className="text-[11px] font-medium text-slate-500">Moved — won’t take place</p>}
                    </div>
                    <div className="min-w-40 flex-1">
                      <p className="flex items-center gap-1.5 text-sm font-medium text-slate-800">{d.group ? <Users className="w-3.5 h-3.5 text-slate-400" /> : <User className="w-3.5 h-3.5 text-slate-400" />}{d.name}</p>
                      <p className="text-xs text-slate-400">{d.tutor ?? 'No teacher'}{d.programNext && !d.plannedId ? ` · program: ${d.programNext}` : ''}</p>
                    </div>
                    {!d.trial && <MoveLesson slotId={d.slotId} date={d.date} moved={!!d.moved} />}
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
              </details>
            ))}
          </div>
        )}
      </section>}
    </div>
  )
}

/** Rows grouped by Kyiv day, in order: [«Mon 28 Dec», rows]. */
function byDay(rows: PlanDateRow[]): [string, PlanDateRow[]][] {
  const out = new Map<string, PlanDateRow[]>()
  for (const r of rows) {
    const day = new Date(r.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Europe/Kyiv' })
    const list = out.get(day)
    if (list) list.push(r)
    else out.set(day, [r])
  }
  return [...out]
}

export function PauseControl({ paused, disabled, onPause, onResume }: { paused: boolean; disabled: boolean; onPause: (until: string | null) => void; onResume: () => void }) {
  const [open, setOpen] = useState(false)
  const [until, setUntil] = useState('')
  if (paused) {
    return (
      <button type="button" disabled={disabled} onClick={onResume} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50">
        <Play className="w-3.5 h-3.5" />Resume
      </button>
    )
  }
  return (
    <span className="relative inline-block">
      <button type="button" disabled={disabled} onClick={() => setOpen(o => !o)} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50">
        <Pause className="w-3.5 h-3.5" />Pause
      </button>
      {open && (
        <span className="absolute right-0 z-20 mt-1 block w-64 space-y-2 rounded-2xl bg-white p-3 shadow-xl ring-1 ring-slate-200">
          <span className="block space-y-1 text-xs text-slate-600">
            <span className="block">Until (optional, inclusive)</span>
            <DatePicker label="Pause until" value={until} onChange={setUntil} min={kyivDate(new Date())} placeholder="Until I resume" clearable />
          </span>
          <span className="block text-[11px] text-slate-400">{until ? 'Lessons come back by themselves after this date.' : 'No date: paused until you press Resume.'}</span>
          <button type="button" disabled={disabled} onClick={() => { setOpen(false); onPause(until || null) }} className="w-full rounded-xl bg-amber-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-amber-600">Pause</button>
        </span>
      )}
    </span>
  )
}
