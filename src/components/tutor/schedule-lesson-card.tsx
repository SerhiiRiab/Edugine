'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { BookMarked, History, CalendarCheck, Clock, Heart, Map as MapIcon, Play, SkipForward, Undo2, User, Users } from 'lucide-react'
import { skipProgramLesson, startScheduledLesson } from '@/lib/actions/schedule'
import type { LessonInfo, TargetPlan } from '@/lib/schedule/plan'
import { canStartNow, type Occurrence } from '@/lib/schedule/core'
import type { LessonOption } from '@/lib/schedule/server'

export interface ScheduleCardData extends Occurrence {
  target: string
  group: boolean
  members: string[]
  plan?: TargetPlan | null
  planned?: { id: string; title: string } | null
  /** Cover / module / skills of the suggested lessons, by lesson id. */
  info?: Record<string, LessonInfo>
}

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })

export function ScheduleLessonCard({ card, options }: { card: ScheduleCardData; options: LessonOption[] }) {
  const step = card.plan?.program?.step
  const programNext = card.plan?.program?.step.nextId ?? null
  const [lessonId, setLessonId] = useState(card.planned?.id ?? programNext ?? '')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t) }, [])
  const open = now ? canStartNow(card, now) : false
  const live = now ? now >= new Date(card.start) : false
  const extra: LessonOption[] = [
    card.planned, programNext ? { id: programNext, title: card.plan?.program?.nextTitle ?? 'Lesson' } : null,
    ...(card.plan?.wishes ?? []), ...(card.plan?.map ?? []),
  ].filter((x): x is { id: string; title: string } => !!x && !options.some(o => o.id === x.id)).map(x => ({ id: x.id, title: x.title, group: 'Suggested' }))
  const allOptions = [...extra, ...options]
  const groups = [...new Set(allOptions.map(o => o.group))]
  const skip = (id: string, undo: boolean) => { setError(null); start(async () => { const r = await skipProgramLesson(card.slotId, id, undo); if (!r.ok) setError(r.error) }) }

  return (
    <div className={`rounded-3xl bg-white p-5 ring-1 shadow-sm ${open ? 'ring-violet-300 shadow-violet-100' : 'ring-slate-200/80'}`}>
      <div className="flex flex-wrap items-start gap-4">
        <div className={`rounded-2xl px-3 py-2 text-center ${open ? 'bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
          <p className="text-lg font-black tabular-nums leading-none">{time(card.start)}</p>
          <p className="text-[11px] opacity-80 mt-1 tabular-nums">– {time(card.end)}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-bold text-slate-900">
            {card.group ? <Users className="w-4 h-4 text-slate-400" /> : <User className="w-4 h-4 text-slate-400" />}
            {card.target}
            {open && <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">{live ? 'Now' : 'Soon'}</span>}
          </p>
          <p className="text-sm text-slate-500 mt-0.5 line-clamp-2">{card.members.length ? card.members.join(', ') : 'No students yet'}</p>
        </div>
      </div>
      {card.plan?.previous && (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <History className="w-3.5 h-3.5 text-slate-400" />
          Previous lesson: <span className="font-medium text-slate-700">{card.plan.previous.title}</span>
          {card.plan.previous.at && <span>· {new Date(card.plan.previous.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/Kyiv' })}</span>}
          {card.plan.previous.sessionId && <Link href={`/tutor/history/${card.plan.previous.sessionId}`} className="font-semibold text-violet-700 hover:underline">Results →</Link>}
        </p>
      )}
      {(card.planned || card.plan?.program || card.plan?.wishes.length || card.plan?.map.length) ? (
        <div className="mt-4 space-y-1.5">
          {card.planned && <Pick icon={<CalendarCheck className="w-4 h-4" />} tone="violet" label="Planned by the school" title={card.planned.title} active={lessonId === card.planned.id} onPick={() => setLessonId(card.planned!.id)} />}
          {card.plan?.program && step && (programNext ? (
            <Pick icon={<BookMarked className="w-4 h-4" />} tone="indigo" label={`${card.plan.program.title}${card.info?.[programNext]?.module ? ` · ${card.info[programNext].module}` : ''} · lesson ${step.position} of ${step.total}`} title={card.plan.program.nextTitle ?? 'Lesson'} active={lessonId === programNext} onPick={() => setLessonId(programNext)}
              extra={<button type="button" disabled={pending} onClick={() => { if (window.confirm('Skip this lesson of the program? The next one comes up.')) skip(programNext, false) }} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-white hover:text-slate-800"><SkipForward className="w-3.5 h-3.5" />Skip</button>} />
          ) : (
            <p className="rounded-2xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{card.plan.program.title}: every lesson done 🎉</p>
          ))}
          {card.plan?.program?.lastSkippedId && (
            <button type="button" disabled={pending} onClick={() => skip(card.plan!.program!.lastSkippedId!, true)} className="inline-flex items-center gap-1 px-1 text-xs text-slate-400 hover:text-slate-700"><Undo2 className="w-3 h-3" />Undo the last skip</button>
          )}
          {card.plan?.wishes.map(w => <Pick key={w.id} icon={<Heart className="w-4 h-4" />} tone="rose" label={w.why} title={w.title} active={lessonId === w.id} onPick={() => setLessonId(w.id)} />)}
          {card.plan?.map.map(w => <Pick key={w.id} icon={<MapIcon className="w-4 h-4" />} tone="emerald" label={`From the map: ${w.why}`} title={w.title} active={lessonId === w.id} onPick={() => setLessonId(w.id)} />)}
        </div>
      ) : null}
      {lessonId && card.info?.[lessonId] && <LessonPreview title={allOptions.find(o => o.id === lessonId)?.title ?? ''} info={card.info[lessonId]} />}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <select value={lessonId} onChange={e => setLessonId(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">
          <option value="">Choose the lesson…</option>
          {groups.map(g => (
            <optgroup key={g} label={g}>{allOptions.filter(o => o.group === g).map(o => <option key={o.id} value={o.id}>{o.title}</option>)}</optgroup>
          ))}
        </select>
        {open ? (
          <button type="button" disabled={!lessonId || pending}
            onClick={() => { setError(null); start(async () => { const r = await startScheduledLesson(card.slotId, card.date, lessonId); if (r && !r.ok) setError(r.error) }) }}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 disabled:opacity-50">
            <Play className="w-4 h-4" />{pending ? 'Starting…' : 'Start'}
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400"><Clock className="w-3.5 h-3.5" />Start opens 30 min before</span>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
    </div>
  )
}

const TONES: Record<string, string> = {
  violet: 'bg-violet-100 text-violet-700', indigo: 'bg-indigo-100 text-indigo-700', rose: 'bg-rose-100 text-rose-600', emerald: 'bg-emerald-100 text-emerald-700',
}

function Pick({ icon, tone, label, title, active, onPick, extra }: { icon: React.ReactNode; tone: string; label: string; title: string; active: boolean; onPick: () => void; extra?: React.ReactNode }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl px-3 py-2 ring-1 transition ${active ? 'bg-violet-50 ring-violet-300' : 'bg-slate-50 ring-transparent hover:ring-slate-200'}`}>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${TONES[tone]}`}>{icon}</span>
      <button type="button" onClick={onPick} className="min-w-0 flex-1 text-left">
        <p className="truncate text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
        <p className="truncate text-sm font-semibold text-slate-800">{title}</p>
      </button>
      {extra}
      <span className={`text-xs font-semibold ${active ? 'text-violet-700' : 'text-slate-300'}`}>{active ? '✓ Chosen' : ''}</span>
    </div>
  )
}


function LessonPreview({ title, info }: { title: string; info: LessonInfo }) {
  return (
    <div className="mt-4 flex gap-4 rounded-2xl bg-gradient-to-br from-slate-50 to-violet-50/60 p-3 ring-1 ring-slate-200/70">
      {info.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={info.cover} alt="" className="h-20 w-28 shrink-0 rounded-xl object-cover ring-1 ring-black/5" />
      ) : (
        <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-xl bg-white text-[11px] text-slate-300 ring-1 ring-slate-200">No photo</div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500">{[info.module && `Module: ${info.module}`, info.level].filter(Boolean).join(' · ') || '\u00a0'}</p>
        {info.skills.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {info.skills.map(k => <span key={k} className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">{k}</span>)}
          </div>
        )}
      </div>
    </div>
  )
}
