'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarClock } from 'lucide-react'
import { moveScheduledLesson, type DateMove } from '@/lib/actions/schedule'
import { kyivDate } from '@/lib/schedule/core'

// «Move» for one timetable lesson (148; owner: no «cancel», only «moved»):
// to a new date and time, or «new date later»; «Back to the usual time».

const hm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/Kyiv' })

export function MoveLesson({ slotId, date, start, end, changed }: { slotId: string; date: string; start: string; end: string; changed: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<'move' | 'later'>('move')
  const [newDate, setNewDate] = useState(kyivDate(new Date(start)))
  const [from, setFrom] = useState(hm(start))
  const [to, setTo] = useState(hm(end))
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, run] = useTransition()

  const save = (move: DateMove) => {
    setError(null)
    run(async () => {
      const r = await moveScheduledLesson(slotId, date, move, reason)
      if (r.ok) { setOpen(false); router.refresh() } else setError(r.error)
    })
  }
  const input = 'rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300'

  return (
    <div className="relative inline-block">
      <button type="button" onClick={() => setOpen(o => !o)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800">
        <CalendarClock className="w-3.5 h-3.5" />Move
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-80 space-y-3 rounded-2xl bg-white p-4 text-left font-normal shadow-xl ring-1 ring-slate-200">
          <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs">
            <button type="button" onClick={() => setKind('move')} className={`rounded-full px-3 py-1 font-medium ${kind === 'move' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-600'}`}>New date</button>
            <button type="button" onClick={() => setKind('later')} className={`rounded-full px-3 py-1 font-medium ${kind === 'later' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-600'}`}>Date later</button>
          </div>
          {kind === 'move' ? (
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" value={newDate} onChange={e => setNewDate(e.target.value)} className={input} />
              <input type="time" value={from} onChange={e => setFrom(e.target.value)} className={`${input} w-28`} />
              <span className="text-slate-400">–</span>
              <input type="time" value={to} onChange={e => setTo(e.target.value)} className={`${input} w-28`} />
            </div>
          ) : (
            <p className="text-xs text-slate-500">Students see «Перенесено, нову дату повідомимо». Set the new date when you know it.</p>
          )}
          <input value={reason} onChange={e => setReason(e.target.value)} maxLength={200} placeholder="Note for the school (optional)" className={`${input} w-full`} />
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="flex items-center justify-between gap-2">
            {changed ? (
              <button type="button" disabled={pending} onClick={() => save({ kind: 'usual' })} className="text-xs font-medium text-slate-500 hover:text-slate-800">Back to the usual time</button>
            ) : <span />}
            <button type="button" disabled={pending} onClick={() => save(kind === 'move' ? { kind: 'move', date: newDate, startTime: from, endTime: to } : { kind: 'later' })}
              className="rounded-xl bg-violet-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60">
              {pending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
