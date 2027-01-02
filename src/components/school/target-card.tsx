'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { BookMarked } from 'lucide-react'
import { assignScheduleProgram, deleteScheduleSlot, setSchedulePaused } from '@/lib/actions/schedule'
import { setLessonRate } from '@/lib/actions/rates'
import { CURRENCIES, money, newestFirst, rateOn, type RateRow } from '@/lib/school/rates-core'
import { isOneOff } from '@/lib/schedule/core'
import type { SlotView } from '@/lib/schedule/server'
import { PauseControl } from './schedule-plans'
import { DatePicker } from '@/components/ui/date-time-picker'
import { SlotCard } from './schedule-manager'

// The parts of a group / individual card (stage 15б, owner 2027-01-02):
// course and pause, the timetable, the teacher's rate and the client's price.

type Target = 'group' | 'student'
const fmtDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const field = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300'

function useRun() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) => {
    setError(null)
    start(async () => { const r = await fn(); if (!r.ok) setError(r.error ?? 'Could not save.'); else { after?.(); router.refresh() } })
  }
  return { pending, error, run }
}

export function TargetCourse({ target, id, programId, progress, paused, pausedUntil, programs }: {
  target: Target; id: string; programId: string | null; progress: string | null; paused: boolean; pausedUntil: string | null; programs: { id: string; title: string }[]
}) {
  const { pending, error, run } = useRun()
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <select disabled={pending} value={programId ?? ''} onChange={e => run(() => assignScheduleProgram(target, id, e.target.value || null))} aria-label="Course" className={`${field} w-80 max-w-full`}>
          <option value="">No course</option>
          {programs.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
        {paused && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">{pausedUntil ? `Paused till ${fmtDate(pausedUntil)}` : 'Paused'}</span>}
        <PauseControl paused={paused} disabled={pending} onPause={until => run(() => setSchedulePaused(target, id, true, until))} onResume={() => run(() => setSchedulePaused(target, id, false))} />
      </div>
      {progress && <p className="text-xs text-slate-500"><BookMarked className="mr-1 inline w-3.5 h-3.5 text-brand-500" />{progress}</p>}
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  )
}

export function TargetSlots({ slots }: { slots: SlotView[] }) {
  const { error, run } = useRun()
  const weekly = slots.filter(s => !isOneOff(s)).sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime))
  const once = slots.filter(isOneOff).sort((a, b) => `${a.startsOn}${a.startTime}`.localeCompare(`${b.startsOn}${b.startTime}`))
  const del = (s: SlotView, msg: string) => { if (window.confirm(msg)) run(() => deleteScheduleSlot(s.id)) }
  if (!slots.length) return <p className="text-sm text-slate-500">No lessons in the schedule yet.</p>
  return (
    <div className="space-y-3">
      {weekly.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {weekly.map(s => (
            <div key={s.id}>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][s.weekday - 1]} · every week</p>
              <SlotCard s={s} onDelete={() => del(s, 'Remove this lesson from every week?')} />
            </div>
          ))}
        </div>
      )}
      {once.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {once.map(s => <div key={s.id}><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">One lesson</p><SlotCard s={s} date={s.startsOn} onDelete={() => del(s, 'Remove this lesson?')} /></div>)}
        </div>
      )}
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  )
}

export function RatesCard({ target, id, rows, today }: { target: Target; id: string; rows: RateRow[] | null; today: string }) {
  const { pending, error, run } = useRun()
  const current = rows ? rateOn(rows, today) : null
  const next = rows ? rows.filter(r => r.from > today).sort((a, b) => a.from.localeCompare(b.from))[0] ?? null : null
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState(today)
  const [rate, setRate] = useState(current?.teacherRate?.toString() ?? '')
  const [price, setPrice] = useState(current?.clientPrice?.toString() ?? '')
  const [currency, setCurrency] = useState<string>(current?.currency ?? 'UAH')
  if (rows === null) return <p className="text-sm text-slate-500">Available once migration 162 has been run.</p>
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Teacher’s rate per lesson</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{current ? money(current.teacherRate, current.currency) : '—'}</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Client’s price per lesson</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{current ? money(current.clientPrice, current.currency) : '—'}</p>
        </div>
      </div>
      {current && <p className="text-xs text-slate-500">In force since {fmtDate(current.from)}.</p>}
      {next && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800">From {fmtDate(next.from)}: rate {money(next.teacherRate, next.currency)}, price {money(next.clientPrice, next.currency)}.</p>}
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">{rows.length ? 'Change rate or price' : 'Set rate and price'}</button>
      ) : (
        <form onSubmit={e => { e.preventDefault(); run(() => setLessonRate(target, id, { from, teacherRate: rate, clientPrice: price, currency }), () => setOpen(false)) }} className="space-y-3 rounded-2xl p-4 ring-1 ring-slate-200">
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1 text-sm"><span className="block text-slate-600">Teacher’s rate</span><input inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} placeholder="350" className={`${field} w-32`} /></label>
            <label className="space-y-1 text-sm"><span className="block text-slate-600">Client’s price</span><input inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} placeholder="600" className={`${field} w-32`} /></label>
            <label className="space-y-1 text-sm"><span className="block text-slate-600">Currency</span>
              <select value={currency} onChange={e => setCurrency(e.target.value)} className={field}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select>
            </label>
            <span className="space-y-1 text-sm"><span className="block text-slate-600">From</span><DatePicker label="Applies from" value={from} onChange={setFrom} min={today} /></span>
          </div>
          <p className="text-xs text-slate-500">Applies to lessons from this date on. Lessons before it keep the old rate and price.</p>
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">{pending ? 'Saving…' : 'Save'}</button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-xl px-3 py-2 text-sm text-slate-500 hover:text-slate-800">Cancel</button>
          </div>
        </form>
      )}
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {rows.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-600">History of changes ({rows.length})</summary>
          <table className="mt-2 w-full text-left">
            <thead className="text-xs text-slate-400"><tr><th className="py-1 font-medium">From</th><th className="font-medium">Teacher’s rate</th><th className="font-medium">Client’s price</th><th className="font-medium">Set by</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {newestFirst(rows).map(r => (
                <tr key={r.from}><td className="py-1.5 tabular-nums">{fmtDate(r.from)}</td><td className="tabular-nums">{money(r.teacherRate, r.currency)}</td><td className="tabular-nums">{money(r.clientPrice, r.currency)}</td><td className="text-slate-500">{r.setBy ?? '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  )
}
