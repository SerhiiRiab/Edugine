'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { ArrowLeft, BookMarked, CalendarCheck, Clock, Heart, History, Map as MapIcon, Play, Search, SkipForward, Undo2, User, Users } from 'lucide-react'
import { skipProgramLesson, startScheduledLesson, startTrialLesson } from '@/lib/actions/schedule'
import type { LessonInfo, TargetPlan } from '@/lib/schedule/plan'
import { canStartNow, type Occurrence } from '@/lib/schedule/core'
import type { LessonOption } from '@/lib/schedule/server'
import { MoveRequestButton } from '@/components/schedule/move-request-button'
import type { MoveStatus } from '@/lib/schedule/move-requests-core'
import { MoveLesson } from '@/components/schedule/move-lesson'

// One timetable lesson for the teacher (owner, 2026-12-25): the MAIN lesson
// on top with Start — the coordinator's planned lesson, else the program's
// next one; «Other options» below (program lesson, wishes, from the map, any
// lesson). Picking another option puts it on top, «Back to the main lesson».

export interface ScheduleCardData extends Occurrence {
  /** A trial lesson (trial request id): Start = startTrialLesson. */
  trialId?: string | null
  target: string
  group: boolean
  members: string[]
  plan?: TargetPlan | null
  planned?: { id: string; title: string } | null
  /** Cover / module / skills of the suggested lessons, by lesson id. */
  info?: Record<string, LessonInfo>
  /** 15є: the teacher's own move request for this date. */
  moveStatus?: MoveStatus | null
}

type Source = 'planned' | 'program' | 'wish' | 'map' | 'any'
interface Choice { id: string; title: string; source: Source; label: string }

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/Kyiv' })

const SOURCE_UI: Record<Source, { icon: typeof BookMarked; tone: string }> = {
  planned: { icon: CalendarCheck, tone: 'bg-brand-100 text-brand-700' },
  program: { icon: BookMarked, tone: 'bg-brand-100 text-brand-700' },
  wish: { icon: Heart, tone: 'bg-rose-100 text-rose-600' },
  map: { icon: MapIcon, tone: 'bg-emerald-100 text-emerald-700' },
  any: { icon: Search, tone: 'bg-slate-100 text-slate-600' },
}

export function ScheduleLessonCard({ card, options }: { card: ScheduleCardData; options: LessonOption[] }) {
  const program = card.plan?.program ?? null
  const step = program?.step
  const programNext = step?.nextId ?? null
  const programLabel = program && step ? `${program.title}${programNext && card.info?.[programNext]?.module ? ` · ${card.info[programNext].module}` : ''} · lesson ${step.position} of ${step.total}` : ''

  const programChoice: Choice | null = programNext ? { id: programNext, title: program?.nextTitle ?? 'Lesson', source: 'program', label: programLabel } : null
  const plannedChoice: Choice | null = card.planned ? { id: card.planned.id, title: card.planned.title, source: 'planned', label: 'Planned by the school for this date' } : null
  // A trial lesson has no program: the first suggestion for the student's weak topics leads.
  const trialPick = card.trialId ? (card.plan?.map[0] ? { ...card.plan.map[0], source: 'map' as const, label: `For the trial — from the map: ${card.plan.map[0].why}` } : card.plan?.wishes[0] ? { ...card.plan.wishes[0], source: 'wish' as const, label: `For the trial — ${card.plan.wishes[0].why}` } : null) : null
  const main = plannedChoice ?? programChoice ?? (trialPick ? { id: trialPick.id, title: trialPick.title, source: trialPick.source, label: trialPick.label } : null)
  const others: Choice[] = [
    ...(plannedChoice && programChoice && programChoice.id !== plannedChoice.id ? [programChoice] : []),
    ...(card.plan?.wishes ?? []).map(w => ({ id: w.id, title: w.title, source: 'wish' as const, label: w.why })),
    ...(card.plan?.map ?? []).map(w => ({ id: w.id, title: w.title, source: 'map' as const, label: `From the map: ${w.why}` })),
  ].filter(c => c.id !== main?.id)

  const [chosen, setChosen] = useState<Choice | null>(main)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t) }, [])
  const open = now ? canStartNow(card, now) : false
  const live = now ? now >= new Date(card.start) : false
  const groups = [...new Set(options.map(o => o.group))]
  const isMain = !!chosen && chosen.id === main?.id
  const info = chosen ? card.info?.[chosen.id] : undefined

  const skip = (id: string, undo: boolean) => { setError(null); start(async () => { const r = await skipProgramLesson(card.slotId, id, undo); if (!r.ok) setError(r.error) }) }
  const go = () => { if (!chosen) return; setError(null); start(async () => { const r = card.trialId ? await startTrialLesson(card.trialId, chosen.id) : await startScheduledLesson(card.slotId, card.date, chosen.id); if (r && !r.ok) setError(r.error) }) }

  return (
    <div className={`rounded-3xl p-5 ring-1 shadow-sm ${card.cancelled ? 'bg-slate-50/70 opacity-80' : 'bg-white'} ${open ? 'ring-brand-300 shadow-brand-100' : 'ring-slate-200/80'}`}>
      {/* When and who */}
      <div className="flex flex-wrap items-start gap-4">
        <div className={`rounded-2xl px-3 py-2 text-center ${open ? 'bg-gradient-to-br from-brand-600 to-lilac-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
          <p className="text-lg font-bold tabular-nums leading-none">{time(card.start)}</p>
          <p className="text-[11px] opacity-80 mt-1 tabular-nums">– {time(card.end)}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-bold text-slate-900">
            {card.group ? <Users className="w-4 h-4 text-slate-400" /> : <User className="w-4 h-4 text-slate-400" />}
            {card.target}
            {card.trialId && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">Trial lesson</span>}
            {open && <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">{live ? 'Now' : 'Soon'}</span>}
            {card.cancelled && <span className="ml-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Moved</span>}
            {!card.trialId && <span className="ml-auto inline-flex flex-wrap items-center justify-end gap-1">{!card.cancelled && <MoveRequestButton slotId={card.slotId} date={card.date} status={card.moveStatus} lang="en" />}<MoveLesson slotId={card.slotId} date={card.date} moved={!!card.cancelled} /></span>}
          </p>
          <p className="text-sm text-slate-500 mt-0.5 line-clamp-2">{card.members.length ? card.members.join(', ') : 'No students yet'}</p>
          {card.plan?.previous && (
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <History className="w-3.5 h-3.5 text-slate-400" />
              Previous lesson: <span className="font-medium text-slate-700">{card.plan.previous.title}</span>
              {card.plan.previous.at && <span>· {day(card.plan.previous.at)}</span>}
              {card.plan.previous.sessionId && <Link href={`/tutor/history/${card.plan.previous.sessionId}`} className="font-semibold text-brand-700 hover:underline">Results →</Link>}
            </p>
          )}
        </div>
      </div>

      {card.cancelled ? (
        <p className="mt-4 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-200">
          Moved — this lesson won’t take place; the schedule goes on as usual. To make it up, the school adds a one-off lesson.
        </p>
      ) : <>
      {/* The lesson to teach */}
      <div className={`mt-4 rounded-2xl p-4 ring-1 ${chosen ? 'bg-gradient-to-br from-brand-50 via-white to-brand-50 ring-brand-200' : 'bg-slate-50 ring-slate-200'}`}>
        {chosen ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                {isMain ? 'Main lesson' : 'Your choice'}
                <span className="font-medium normal-case tracking-normal text-slate-500">· {chosen.label}</span>
              </p>
              {chosen.source === 'program' && isMain && (
                <button type="button" disabled={pending} onClick={() => { if (window.confirm('Skip this lesson of the program? The next one comes up.')) skip(chosen.id, false) }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-white hover:text-slate-800">
                  <SkipForward className="w-3.5 h-3.5" />Skip
                </button>
              )}
            </div>
            <div className="mt-2 flex gap-4">
              {info?.cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={info.cover} alt="" className="h-24 w-36 shrink-0 rounded-xl object-cover ring-1 ring-black/5" />
              ) : info ? (
                <div className="flex h-24 w-36 shrink-0 items-center justify-center rounded-xl bg-white text-[11px] text-slate-300 ring-1 ring-slate-200">No photo</div>
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold leading-snug text-slate-900">{chosen.title}</p>
                {info && (info.module || info.level) && <p className="text-xs text-slate-500">{[info.module, info.level].filter(Boolean).join(' · ')}</p>}
                {info && info.skills.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {info.skills.map(k => <span key={k} className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">{k}</span>)}
                  </div>
                )}
                {!isMain && main && (
                  <button type="button" onClick={() => setChosen(main)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
                    <ArrowLeft className="w-3.5 h-3.5" />Back to the main lesson: {main.title}
                  </button>
                )}
              </div>
            </div>
          </>
        ) : program && !programNext ? (
          <p className="text-sm text-emerald-800">{program.title}: every lesson done 🎉 Choose a lesson below.</p>
        ) : (
          <p className="text-sm text-slate-500">{card.trialId ? 'Trial lesson: pick a lesson for the student’s weak topics below, or any lesson.' : 'No program or planned lesson here — choose one below.'}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {open ? (
            <button type="button" disabled={!chosen || pending} onClick={go}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-200 hover:bg-brand-700 disabled:opacity-50">
              <Play className="w-4 h-4" />{pending ? 'Starting…' : 'Start'}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400"><Clock className="w-3.5 h-3.5" />Start opens 30 min before</span>
          )}
          {program?.lastSkippedId && (
            <button type="button" disabled={pending} onClick={() => skip(program.lastSkippedId!, true)} className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-700"><Undo2 className="w-3 h-3" />Undo the last skip</button>
          )}
        </div>
      </div>

      {/* Other options */}
      <div className="mt-4">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Other options</p>
        <div className="space-y-1.5">
          {others.map(c => {
            const ui = SOURCE_UI[c.source]
            const Icon = ui.icon
            const active = chosen?.id === c.id
            return (
              <button key={`${c.source}-${c.id}`} type="button" onClick={() => setChosen(c)}
                className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left ring-1 transition ${active ? 'bg-brand-50 ring-brand-300' : 'bg-slate-50 ring-transparent hover:ring-slate-200'}`}>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${ui.tone}`}><Icon className="w-4 h-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-medium uppercase tracking-wide text-slate-400">{c.label}</span>
                  <span className="block truncate text-sm font-semibold text-slate-800">{c.title}</span>
                </span>
                <span className={`text-xs font-semibold ${active ? 'text-brand-700' : 'text-slate-400'}`}>{active ? '✓ Chosen' : 'Use'}</span>
              </button>
            )
          })}
          <label className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2">
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${SOURCE_UI.any.tone}`}><Search className="w-4 h-4" /></span>
            <select value={chosen?.source === 'any' ? chosen.id : ''} onChange={e => {
              const o = options.find(x => x.id === e.target.value)
              if (o) setChosen({ id: o.id, title: o.title, source: 'any', label: o.group })
            }} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300">
              <option value="">Any other lesson…</option>
              {groups.map(g => <optgroup key={g} label={g}>{options.filter(o => o.group === g).map(o => <option key={o.id} value={o.id}>{o.title}</option>)}</optgroup>)}
            </select>
          </label>
        </div>
      </div>
      </>}
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
    </div>
  )
}
