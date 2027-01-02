'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { BookMarked, ChevronRight, Pause, Play, User, Users } from 'lucide-react'
import { assignScheduleProgram, setPlannedLesson, setSchedulePaused } from '@/lib/actions/schedule'
import { MoveLesson } from '@/components/schedule/move-lesson'
import { DatePicker } from '@/components/ui/date-time-picker'
import { kyivDate } from '@/lib/schedule/core'
import { ukCount, UK } from '@/lib/ui/plural-uk'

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
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => { setError(null); start(async () => { const r = await fn(); if (!r.ok) setError(r.error ?? 'Не вдалося зберегти.'); else router.refresh() }) }
  const groups = [...new Set(lessons.map(l => l.group ?? ''))]

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {part === 'groups' && <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
        <h2 className="font-semibold text-slate-800">Групи й індивідуали</h2>
        <p className="text-sm text-slate-500 mb-4">Програма кожного (викладач бачить її наступний урок; урок зараховується, коли відбувся). «Пауза» зупиняє уроки — до відновлення або до дати; у розкладах нічого не видно, і нічого не рахується пропущеним.</p>
        {targets.length === 0 ? <p className="text-sm text-slate-400">Спершу додайте уроки в розклад.</p> : (
          <div className="divide-y divide-slate-100">
            {targets.map(t => (
              <div key={t.key} className="flex flex-wrap items-center gap-3 py-3">
                <p className="flex min-w-48 flex-1 items-center gap-1.5 font-medium text-slate-800">
                  {t.target === 'group' ? <Users className="w-4 h-4 text-slate-400" /> : <User className="w-4 h-4 text-slate-400" />}{t.name}
                  {t.paused && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">{t.pausedUntil ? `Пауза до ${new Date(`${t.pausedUntil}T12:00:00Z`).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })}` : 'Пауза'}</span>}
                </p>
                <PauseControl paused={t.paused} disabled={pending} onPause={until => run(() => setSchedulePaused(t.target, t.targetId, true, until))} onResume={() => run(() => setSchedulePaused(t.target, t.targetId, false))} />
                <select disabled={pending} value={t.programId ?? ''} onChange={e => run(() => assignScheduleProgram(t.target, t.targetId, e.target.value || null))} className={`${select} w-72 max-w-full`}>
                  <option value="">Без програми</option>
                  {programs.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
                {t.progress && <p className="w-full text-xs text-slate-500 sm:w-auto"><BookMarked className="mr-1 inline w-3.5 h-3.5 text-brand-500" />{t.progress}</p>}
              </div>
            ))}
          </div>
        )}
      </section>}

      {part === 'days' && <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
        <h2 className="font-semibold text-slate-800">Найближчі два тижні</h2>
        <p className="text-sm text-slate-500 mb-4">Необов’язково: оберіть урок на дату. Інакше обирає викладач (пропонується наступний урок програми).</p>
        {dates.length === 0 ? <p className="text-sm text-slate-400">Уроків на найближчі два тижні немає.</p> : (
          <div className="space-y-2">
            {byDay(dates).map(([day, rows], i) => (
              <details key={day} open={i < 2} className="group rounded-2xl ring-1 ring-slate-100 open:ring-slate-200">
                <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-2.5 hover:bg-slate-50">
                  <ChevronRight className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-90" />
                  <span className="flex-1 font-semibold text-slate-800">{day}</span>
                  <span className="text-xs text-slate-500">{ukCount(rows.length, UK.lesson)}</span>
                </summary>
                <div className="divide-y divide-slate-100 px-4 pb-1">
                  {rows.map(d => (
                  <div key={`${d.slotId}-${d.date}`} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="w-28">
                      <p className={`text-sm font-semibold tabular-nums ${d.moved ? 'text-slate-400 line-through' : 'text-brand-800'}`}>{new Date(d.at).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })}–{new Date(d.end).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })}</p>
                      {d.moved && <p className="text-[11px] font-medium text-slate-500">Перенесено — не відбудеться</p>}
                    </div>
                    <div className="min-w-40 flex-1">
                      <p className="flex items-center gap-1.5 text-sm font-medium text-slate-800">{d.group ? <Users className="w-3.5 h-3.5 text-slate-400" /> : <User className="w-3.5 h-3.5 text-slate-400" />}{d.name}</p>
                      <p className="text-xs text-slate-400">{d.tutor ?? 'Без викладача'}{d.programNext && !d.plannedId ? ` · програма: ${d.programNext}` : ''}</p>
                    </div>
                    {!d.trial && <MoveLesson slotId={d.slotId} date={d.date} moved={!!d.moved} lang="uk" />}
                    {d.trial ? (
                      <p className="w-72 max-w-full text-xs text-amber-800"><span className="mr-1 rounded-full bg-amber-100 px-2 py-0.5 font-semibold">Пробний урок</span>задається в заявках на пробний</p>
                    ) : (
                    <select disabled={pending} value={d.plannedId ?? ''} onChange={e => run(() => setPlannedLesson(d.slotId, d.date, e.target.value || null))} className={`${select} w-72 max-w-full`}>
                      <option value="">Обирає викладач</option>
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
    const day = new Date(r.at).toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Europe/Kyiv' })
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
        <Play className="w-3.5 h-3.5" />Відновити
      </button>
    )
  }
  return (
    <span className="relative inline-block">
      <button type="button" disabled={disabled} onClick={() => setOpen(o => !o)} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50">
        <Pause className="w-3.5 h-3.5" />Пауза
      </button>
      {open && (
        <span className="absolute right-0 z-20 mt-1 block w-64 space-y-2 rounded-2xl bg-white p-3 shadow-xl ring-1 ring-slate-200">
          <span className="block space-y-1 text-xs text-slate-600">
            <span className="block">До (необов’язково, включно)</span>
            <DatePicker label="Пауза до" value={until} onChange={setUntil} min={kyivDate(new Date())} placeholder="Доки не відновлю" clearable />
          </span>
          <span className="block text-[11px] text-slate-400">{until ? 'Після цієї дати уроки повернуться самі.' : 'Без дати: пауза, доки не натиснете «Відновити».'}</span>
          <button type="button" disabled={disabled} onClick={() => { setOpen(false); onPause(until || null) }} className="w-full rounded-xl bg-amber-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-amber-600">Пауза</button>
        </span>
      )}
    </span>
  )
}
