// The school cabinet's date and time picker (stage 15в, owner 2027-01-02:
// «гарний календар, зручний призначати дати і час»). Pure, tested. Dates are
// Kyiv 'YYYY-MM-DD', times 'HH:MM'.

import { addDays, kyivDate, kyivToUtc, weekdayOf } from '@/lib/schedule/core'

export const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'] as const
export const DURATIONS = [45, 60, 90] as const

/** The weeks (Monday first) shown for a month: 'YYYY-MM-DD' cells, days of
 *  the neighbouring months included so every row is full. */
export function monthGrid(year: number, month: number): string[][] {
  const first = `${year}-${String(month + 1).padStart(2, '0')}-01`
  let day = addDays(first, 1 - weekdayOf(first))
  const weeks: string[][] = []
  do {
    const week: string[] = []
    for (let i = 0; i < 7; i++) { week.push(day); day = addDays(day, 1) }
    weeks.push(week)
  } while (Number(day.slice(5, 7)) - 1 === month)
  return weeks
}

/** Today, tomorrow and next Monday (a Monday today → the one after). */
export function quickDates(today: string): { label: string; date: string }[] {
  return [
    { label: 'Сьогодні', date: today },
    { label: 'Завтра', date: addDays(today, 1) },
    { label: 'Наступний понеділок', date: addDays(today, 8 - weekdayOf(today)) },
  ]
}

export const toMinutes = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const fromMinutes = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const addMinutes = (t: string, m: number) => fromMinutes(Math.min(toMinutes(t) + m, 23 * 60 + 59))
export const minutesBetween = (a: string, b: string) => toMinutes(b) - toMinutes(a)

/** Times every `step` minutes from `from` to `to` inclusive. */
export function timeSlots(from = '07:00', to = '22:00', step = 15): string[] {
  const out: string[] = []
  for (let m = toMinutes(from); m <= toMinutes(to); m += step) out.push(fromMinutes(m))
  return out
}

/** «Mon, 4 Jan 2027» for a button; '' for none. */
export function dateLabel(date: string): string {
  if (!date) return ''
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('uk-UA', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** An instant → Kyiv date and time (a trial lesson's scheduled_at). */
export function kyivParts(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: '', time: '' }
  const at = new Date(iso)
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at)
  return { date: kyivDate(at), time }
}

/** Kyiv date + time → ISO; '' when either is missing. */
export const kyivIso = (date: string, time: string) => (date && time ? kyivToUtc(date, time).toISOString() : '')
