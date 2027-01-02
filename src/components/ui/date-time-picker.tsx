'use client'

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react'
import { kyivDate } from '@/lib/schedule/core'
import { DURATIONS, MONTHS, addMinutes, dateLabel, minutesBetween, monthGrid, quickDates, timeSlots } from '@/lib/ui/date-time-core'

// The school cabinet's date and time picker (stage 15в, owner 2027-01-02):
// instead of the browser's fields — a month calendar with past days off,
// «Today / Tomorrow / Next Monday», times as buttons every 15 minutes,
// lesson length 45 / 60 / 90. Kyiv dates and times.

const trigger = 'inline-flex min-w-40 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-800 hover:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-300'
const panel = 'absolute left-0 z-30 mt-1 rounded-2xl bg-white p-3 shadow-xl ring-1 ring-slate-200'

function usePopover() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open])
  return { open, setOpen, ref }
}

export function DatePicker({ value, onChange, min, placeholder = 'Оберіть дату', clearable = false, label }: {
  value: string; onChange: (date: string) => void
  /** Earlier days are off (e.g. today: no lessons in the past). */
  min?: string
  placeholder?: string
  /** Shows «×» to empty an optional date. */
  clearable?: boolean
  label?: string
}) {
  const { open, setOpen, ref } = usePopover()
  const today = kyivDate(new Date())
  const start = value || (min && min > today ? min : today)
  const [year, setYear] = useState(Number(start.slice(0, 4)))
  const [month, setMonth] = useState(Number(start.slice(5, 7)) - 1)
  const shift = (n: number) => { const m = month + n; setYear(year + Math.floor(m / 12)); setMonth(((m % 12) + 12) % 12) }
  const pick = (d: string) => { onChange(d); setOpen(false) }
  const off = (d: string) => !!min && d < min
  return (
    <span ref={ref} className="relative inline-block">
      <button type="button" aria-label={label ?? placeholder} onClick={() => { setOpen(o => !o); if (value) { setYear(Number(value.slice(0, 4))); setMonth(Number(value.slice(5, 7)) - 1) } }} className={trigger}>
        <CalendarDays className="w-4 h-4 shrink-0 text-brand-500" />
        <span className={`flex-1 ${value ? '' : 'text-slate-400'}`}>{value ? dateLabel(value) : placeholder}</span>
        {clearable && value && <span role="button" tabIndex={-1} aria-label="Очистити" onClick={e => { e.stopPropagation(); onChange('') }} className="rounded p-0.5 text-slate-400 hover:text-rose-600"><X className="w-3.5 h-3.5" /></span>}
      </button>
      {open && (
        <span className={`${panel} block w-72`}>
          <span className="mb-2 flex flex-wrap gap-1">
            {quickDates(today).filter(q => !off(q.date)).map(q => (
              <button key={q.label} type="button" onClick={() => pick(q.date)} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${value === q.date ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700 hover:bg-brand-100'}`}>{q.label}</button>
            ))}
          </span>
          <span className="mb-1 flex items-center justify-between">
            <button type="button" onClick={() => shift(-1)} aria-label="Попередній місяць" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><ChevronLeft className="w-4 h-4" /></button>
            <span className="text-sm font-semibold text-slate-800">{MONTHS[month]} {year}</span>
            <button type="button" onClick={() => shift(1)} aria-label="Наступний місяць" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><ChevronRight className="w-4 h-4" /></button>
          </span>
          <span className="grid grid-cols-7 gap-0.5 text-center">
            {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(d => <span key={d} className="py-1 text-[11px] font-semibold text-slate-400">{d}</span>)}
            {monthGrid(year, month).flat().map(d => {
              const other = Number(d.slice(5, 7)) - 1 !== month
              const selected = d === value
              return (
                <button key={d} type="button" disabled={off(d)} onClick={() => pick(d)}
                  className={`h-9 rounded-lg text-sm tabular-nums transition ${selected ? 'bg-brand-600 font-semibold text-white shadow-sm' : off(d) ? 'cursor-not-allowed text-slate-300' : other ? 'text-slate-400 hover:bg-slate-100' : 'text-slate-800 hover:bg-brand-50'} ${d === today && !selected ? 'ring-1 ring-brand-400' : ''}`}>
                  {Number(d.slice(8))}
                </button>
              )
            })}
          </span>
        </span>
      )}
    </span>
  )
}

export function TimePicker({ value, onChange, label, from = '07:00', to = '22:00' }: { value: string; onChange: (time: string) => void; label?: string; from?: string; to?: string }) {
  const { open, setOpen, ref } = usePopover()
  const list = useRef<HTMLSpanElement>(null)
  useEffect(() => { if (open) list.current?.querySelector('[data-on="1"]')?.scrollIntoView({ block: 'center' }) }, [open])
  const times = timeSlots(from, to)
  if (value && !times.includes(value)) times.push(value)
  times.sort()
  return (
    <span ref={ref} className="relative inline-block">
      <button type="button" aria-label={label ?? 'Оберіть час'} onClick={() => setOpen(o => !o)} className={`${trigger} min-w-28`}>
        <Clock className="w-4 h-4 shrink-0 text-brand-500" />
        <span className={`flex-1 tabular-nums ${value ? '' : 'text-slate-400'}`}>{value || '--:--'}</span>
      </button>
      {open && (
        <span ref={list} className={`${panel} grid max-h-64 w-64 grid-cols-4 gap-1 overflow-y-auto`}>
          {times.map(t => (
            <button key={t} type="button" data-on={t === value ? '1' : '0'} onClick={() => { onChange(t); setOpen(false) }}
              className={`rounded-lg py-1.5 text-sm tabular-nums ${t === value ? 'bg-brand-600 font-semibold text-white' : t.endsWith(':00') ? 'bg-slate-50 font-medium text-slate-800 hover:bg-brand-50' : 'text-slate-600 hover:bg-brand-50'}`}>
              {t}
            </button>
          ))}
        </span>
      )}
    </span>
  )
}

/** Start time + length chips (45 / 60 / 90 min) + the end time; the end
 *  follows the start when a length is picked. */
export function LessonTime({ start, end, onChange }: { start: string; end: string; onChange: (start: string, end: string) => void }) {
  const length = start && end ? minutesBetween(start, end) : 0
  return (
    <span className="flex flex-wrap items-end gap-3">
      <span className="space-y-1 text-sm"><span className="block text-slate-600">З</span>
        <TimePicker label="Початок" value={start} onChange={t => onChange(t, addMinutes(t, length > 0 ? length : 60))} />
      </span>
      <span className="space-y-1 text-sm"><span className="block text-slate-600">Тривалість</span>
        <span className="flex gap-1">
          {DURATIONS.map(d => (
            <button key={d} type="button" onClick={() => onChange(start, addMinutes(start, d))}
              className={`rounded-xl px-3 py-2 text-sm font-semibold ${length === d ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{d} хв</button>
          ))}
        </span>
      </span>
      <span className="space-y-1 text-sm"><span className="block text-slate-600">До</span>
        <TimePicker label="Кінець" value={end} onChange={t => onChange(start, t)} from={addMinutes(start || '07:00', 15)} to="23:00" />
      </span>
    </span>
  )
}
