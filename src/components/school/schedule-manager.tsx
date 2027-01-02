'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarDays, Repeat, Trash2, Users, User } from 'lucide-react'
import { createScheduleSlots, deleteScheduleSlot } from '@/lib/actions/schedule'
import { WEEKDAYS_UK, isOneOff, kyivDate, lengthLabelUk, pauseActive } from '@/lib/schedule/core'
import { DatePicker, LessonTime } from '@/components/ui/date-time-picker'
import type { SlotView } from '@/lib/schedule/server'

// Coordinator's timetable (146): the week as columns, and the form to add
// weekly slots (several days at once) or a one-off lesson.

type Opt = { id: string; name: string }
const fmtDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })

export { SlotCard }

export function ScheduleManager({ part, slots, groups, students, tutors, fixed }: {
  part: 'add' | 'week'
  /** On a group / individual card (15б): the target is set, the picker hidden. */
  fixed?: { target: 'group' | 'student'; id: string; tutorId: string | null }
  slots: SlotView[]
  groups: (Opt & { tutorId: string | null; members: number })[]
  students: Opt[]
  tutors: Opt[]
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [kind, setKind] = useState<'weekly' | 'once'>('weekly')
  const [target, setTarget] = useState(fixed ? `${fixed.target}:${fixed.id}` : '')
  const [tutorId, setTutorId] = useState(fixed?.tutorId ?? '')
  const [days, setDays] = useState<number[]>([])
  const [startTime, setStartTime] = useState('15:00')
  const [endTime, setEndTime] = useState('16:00')
  const [startsOn, setStartsOn] = useState('')
  const [once, setOnce] = useState('')
  const today = kyivDate(new Date())

  const byDay = useMemo(() => WEEKDAYS_UK.map((_, i) => slots.filter(s => s.weekday === i + 1 && !isOneOff(s)).sort((a, b) => a.startTime.localeCompare(b.startTime))), [slots])
  const oneOffs = slots.filter(isOneOff).sort((a, b) => `${a.startsOn}${a.startTime}`.localeCompare(`${b.startsOn}${b.startTime}`))

  function pickTarget(v: string) {
    setTarget(v)
    const g = groups.find(x => `group:${x.id}` === v)
    if (g?.tutorId && !tutorId) setTutorId(g.tutorId)
  }

  function save() {
    const [t, id] = target.split(':')
    setError(null)
    start(async () => {
      const r = await createScheduleSlots({
        target: t as 'group' | 'student', targetId: id ?? '', tutorId,
        weekdays: days, startTime, endTime,
        startsOn: kind === 'weekly' ? startsOn || null : null,
        once: kind === 'once' ? once : null,
      })
      if (r.ok) { setDays([]); setOnce(''); router.refresh() } else setError(r.error)
    })
  }

  const input = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300'

  return (
    <div className="space-y-6">
      {part === 'add' && <section className={fixed ? 'space-y-4' : 'rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm space-y-4'}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold text-slate-800 mr-2">{fixed ? 'Додати уроки' : 'Додати в розклад'}</h2>
          <div className="inline-flex rounded-full bg-slate-100 p-1 text-sm">
            <button type="button" onClick={() => setKind('weekly')} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${kind === 'weekly' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'}`}><Repeat className="w-3.5 h-3.5" />Щотижня</button>
            <button type="button" onClick={() => setKind('once')} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${kind === 'once' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'}`}><CalendarDays className="w-3.5 h-3.5" />Один урок</button>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {!fixed && <label className="text-sm space-y-1">
            <span className="text-slate-600">Група або студент</span>
            <select value={target} onChange={e => pickTarget(e.target.value)} className={`${input} w-full`}>
              <option value="">Оберіть…</option>
              <optgroup label="Групи">{groups.map(g => <option key={g.id} value={`group:${g.id}`}>{g.name} ({g.members})</option>)}</optgroup>
              <optgroup label="Студенти">{students.map(s => <option key={s.id} value={`student:${s.id}`}>{s.name}</option>)}</optgroup>
            </select>
          </label>}
          <label className="text-sm space-y-1">
            <span className="text-slate-600">Викладач</span>
            <select value={tutorId} onChange={e => setTutorId(e.target.value)} className={`${input} w-full`}>
              <option value="">Оберіть…</option>
              {tutors.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        </div>
        {kind === 'weekly' ? (
          <div className="space-y-1">
            <span className="text-sm text-slate-600">Дні</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS_UK.map((d, i) => {
                const on = days.includes(i + 1)
                return (
                  <button key={d} type="button" onClick={() => setDays(on ? days.filter(x => x !== i + 1) : [...days, i + 1])}
                    className={`w-12 rounded-xl py-2 text-sm font-semibold transition ${on ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                    {d}
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}
        <div className="flex flex-wrap items-end gap-3">
          {kind === 'once' && (
            <span className="text-sm space-y-1"><span className="block text-slate-600">Дата</span><DatePicker label="Дата уроку" value={once} onChange={setOnce} min={today} /></span>
          )}
          <LessonTime start={startTime} end={endTime} onChange={(a, b) => { setStartTime(a); setEndTime(b) }} />
          {kind === 'weekly' && (
            <span className="text-sm space-y-1"><span className="block text-slate-600">Починаючи з (необов’язково)</span><DatePicker label="Дата початку" value={startsOn} onChange={setStartsOn} min={today} placeholder="Від сьогодні" clearable /></span>
          )}
          <span className="pb-2 text-sm text-slate-400">{endTime > startTime ? lengthLabelUk(startTime, endTime) : ''}</span>
          <button type="button" disabled={pending} onClick={save} className="ml-auto rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
            {pending ? 'Зберігаю…' : 'Додати'}
          </button>
        </div>
        {error && <p className="text-sm text-rose-600">{error}</p>}
      </section>}

      {part === 'week' && <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
        <h2 className="font-semibold text-slate-800 mb-4">Щотижня</h2>
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-7">
          {WEEKDAYS_UK.map((d, i) => (
            <div key={d} className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{d}</p>
              {byDay[i].length === 0 && <p className="text-xs text-slate-300">—</p>}
              {byDay[i].map(s => <SlotCard key={s.id} s={s} onDelete={() => start(async () => { if (window.confirm('Прибрати цей урок з кожного тижня?')) { await deleteScheduleSlot(s.id); router.refresh() } })} />)}
            </div>
          ))}
        </div>
      </section>}

      {part === 'week' && oneOffs.length > 0 && (
        <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm">
          <h2 className="font-semibold text-slate-800 mb-3">Разові уроки</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {oneOffs.map(s => <SlotCard key={s.id} s={s} date={s.startsOn} onDelete={() => start(async () => { if (window.confirm('Прибрати цей урок?')) { await deleteScheduleSlot(s.id); router.refresh() } })} />)}
          </div>
        </section>
      )}
    </div>
  )
}

function SlotCard({ s, date, onDelete }: { s: SlotView; date?: string | null; onDelete: () => void }) {
  const paused = pauseActive(s.pause, kyivDate(new Date()))
  return (
    <div className={`group relative rounded-2xl bg-gradient-to-br from-brand-50 to-brand-50 ring-1 ring-brand-100 p-3 ${paused ? 'opacity-50' : ''}`}>
      <p className="text-sm font-bold text-brand-800 tabular-nums">{date && `${fmtDate(date)} · `}{s.startTime}–{s.endTime}</p>
      <p className="mt-0.5 flex items-center gap-1 text-sm font-medium text-slate-800 leading-snug">
        {s.groupId ? <Users className="w-3.5 h-3.5 shrink-0 text-slate-400" /> : <User className="w-3.5 h-3.5 shrink-0 text-slate-400" />}
        <span className="truncate">{s.target.replace(/^Group «(.*)»$/, '$1')}</span>
      </p>
      <p className="text-xs text-slate-500 truncate">{s.tutorName ?? 'Без викладача'}</p>
      {paused && <p className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">{s.pause?.until ? `Пауза до ${fmtDate(s.pause.until)}` : 'Пауза'}</p>}
      {s.startsOn && !date && <p className="text-[11px] text-slate-400">з {fmtDate(s.startsOn)}</p>}
      <button type="button" onClick={onDelete} title="Прибрати" className="absolute right-2 top-2 rounded-lg p-1 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-white hover:text-rose-600 transition">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
