'use client'

import { useEffect, useState, useTransition } from 'react'
import { Clock, Play, User, Users } from 'lucide-react'
import { startScheduledLesson } from '@/lib/actions/schedule'
import { canStartNow, type Occurrence } from '@/lib/schedule/core'
import type { LessonOption } from '@/lib/schedule/server'

export interface ScheduleCardData extends Occurrence { target: string; group: boolean; members: string[] }

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })

export function ScheduleLessonCard({ card, options }: { card: ScheduleCardData; options: LessonOption[] }) {
  const [lessonId, setLessonId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t) }, [])
  const open = now ? canStartNow(card, now) : false
  const live = now ? now >= new Date(card.start) : false
  const groups = [...new Set(options.map(o => o.group))]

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
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <select value={lessonId} onChange={e => setLessonId(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">
          <option value="">Choose the lesson…</option>
          {groups.map(g => (
            <optgroup key={g} label={g}>{options.filter(o => o.group === g).map(o => <option key={o.id} value={o.id}>{o.title}</option>)}</optgroup>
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
