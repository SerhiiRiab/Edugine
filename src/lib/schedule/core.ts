// Weekly timetable (146): pure rules. Times are Kyiv wall-clock times.

export const TZ = 'Europe/Kyiv'
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

/** «Group «B1»» / «Student» (the loader's English target) in Ukrainian. */
export const ukTarget = (t: string) => t.replace(/^Group «/, 'Група «').replace(/^Student$/, 'Студент')

/** «1 год 30 хв». */
export function lengthLabelUk(startTime: string, endTime: string): string {
  return lengthLabel(startTime, endTime).replace(/(\d+) h\b/, '$1 год').replace(/(\d+) min\b/, '$1 хв')
}
export const WEEKDAYS_UK = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'] as const
export const WEEKDAYS_UK_LONG = ['понеділок', 'вівторок', 'середа', 'четвер', 'пʼятниця', 'субота', 'неділя'] as const

export interface Slot {
  id: string
  weekday: number // 1 = Monday … 7 = Sunday
  startTime: string // 'HH:MM' (or 'HH:MM:SS' from Postgres)
  endTime: string
  startsOn: string | null // 'YYYY-MM-DD'
  endsOn: string | null
}

export interface Occurrence {
  slotId: string
  /** The slot's own Kyiv date 'YYYY-MM-DD' — the key of the date, also when moved. */
  date: string
  start: string // ISO instant
  end: string
  /** «Перенесено» (owner, 2026-12-25): this time the lesson won't happen; the
   *  timetable goes on as usual. Still listed; no Start. */
  cancelled?: boolean
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export const hhmm = (t: string) => t.slice(0, 5)

/** Kyiv date 'YYYY-MM-DD' of an instant. */
export function kyivDate(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
}

/** Offset of Kyiv from UTC at this instant, in minutes. */
function kyivOffset(at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(at)
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value)
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'))
  return Math.round((asUtc - Math.floor(at.getTime() / 60000) * 60000) / 60000)
}

/** The instant of a Kyiv wall-clock date + time. */
export function kyivToUtc(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const guess = Date.UTC(y, m - 1, d, hh, mm)
  let at = new Date(guess - kyivOffset(new Date(guess)) * 60000)
  at = new Date(guess - kyivOffset(at) * 60000)
  return at
}

/** ISO weekday (1 = Monday) of a 'YYYY-MM-DD' date. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return w === 0 ? 7 : w
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** Every lesson of these slots from `fromDate` for `days` days, in time order. */
export function occurrences(slots: Slot[], fromDate: string, days: number): Occurrence[] {
  const out: Occurrence[] = []
  for (let i = 0; i < days; i++) {
    const date = addDays(fromDate, i)
    const wd = weekdayOf(date)
    for (const s of slots) {
      if (s.weekday !== wd) continue
      if (s.startsOn && date < s.startsOn) continue
      if (s.endsOn && date > s.endsOn) continue
      out.push({ slotId: s.id, date, start: kyivToUtc(date, s.startTime).toISOString(), end: kyivToUtc(date, s.endTime).toISOString() })
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start))
}

/** Lessons not over yet, from today (Kyiv), next `days` days. */
export function upcoming(slots: Slot[], now: Date, days = 14): Occurrence[] {
  return occurrences(slots, kyivDate(now), days).filter(o => o.end > now.toISOString())
}


/** Mark the dates marked «Перенесено» (`schedule_lessons.cancelled`, keys `slotId:date`). */
export function markMoved(occ: Occurrence[], moved: Set<string>): Occurrence[] {
  return occ.map(o => (moved.has(`${o.slotId}:${o.date}`) ? { ...o, cancelled: true } : o))
}

/** «Start» is offered from 30 minutes before until the end. */
export function canStartNow(o: Occurrence, now: Date): boolean {
  if (o.cancelled) return false
  const t = now.getTime()
  return t >= new Date(o.start).getTime() - 30 * 60000 && t <= new Date(o.end).getTime()
}

/** A one-off lesson is a slot whose first and last date are the same day. */
export const isOneOff = (s: Pick<Slot, 'startsOn' | 'endsOn'>) => !!s.startsOn && s.startsOn === s.endsOn

export interface SlotInput { weekdays: number[]; startTime: string; endTime: string; startsOn?: string | null; once?: string | null }

/** null = fine; else what is wrong (English, staff UI). */
export function slotProblem(i: SlotInput): string | null {
  if (i.once !== undefined && i.once !== null && i.once !== '') {
    if (!DATE_RE.test(i.once)) return 'Оберіть дату уроку.'
  } else if (!Array.isArray(i.weekdays) || i.weekdays.length === 0) return 'Оберіть хоча б один день.'
  if (!i.once && i.weekdays.some(w => !Number.isInteger(w) || w < 1 || w > 7)) return 'Невідомий день.'
  if (!TIME_RE.test(i.startTime) || !TIME_RE.test(i.endTime)) return 'Час у форматі 15:00.'
  if (hhmm(i.endTime) <= hhmm(i.startTime)) return 'Кінець має бути після початку.'
  if (i.startsOn && !DATE_RE.test(i.startsOn)) return 'Дата початку має бути датою.'
  return null
}

/** «15:00–16:00» and the length, e.g. «1 h 30 min». */
export function lengthLabel(startTime: string, endTime: string): string {
  const [h1, m1] = startTime.split(':').map(Number)
  const [h2, m2] = endTime.split(':').map(Number)
  const mins = h2 * 60 + m2 - (h1 * 60 + m1)
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ')
}

/**
 * Lessons of the last `days` days (over by `now`, not «Перенесено») that
 * didn't take place: no member of theirs has a live result in a session
 * that started within the lesson's time (from 30 min before to its end).
 */
export function notHeld(past: Occurrence[], members: Map<string, string[]>, results: { studentId: string; at: string }[]): Occurrence[] {
  return past.filter(o => {
    if (o.cancelled) return false
    const who = new Set(members.get(o.slotId) ?? [])
    if (!who.size) return false
    const from = new Date(o.start).getTime() - 30 * 60000
    const to = new Date(o.end).getTime()
    return !results.some(r => who.has(r.studentId) && new Date(r.at).getTime() >= from && new Date(r.at).getTime() <= to)
  })
}

/** Lessons of the last `days` days that are over (dates before today and today's finished ones). */
export function pastOccurrences(slots: Slot[], now: Date, days = 7): Occurrence[] {
  return occurrences(slots, addDays(kyivDate(now), -days), days + 1).filter(o => o.end <= now.toISOString())
}

/** A pause of a group / student (148): from a Kyiv date, until one (inclusive) or open-ended. */
export interface Pause { from: string; until: string | null }

/** Is this Kyiv date inside the pause? */
export const pausedOn = (date: string, p: Pause | null | undefined) => !!p && date >= p.from && (!p.until || date <= p.until)

/** The pause still matters today or later (an «until» in the past = over). */
export const pauseActive = (p: Pause | null | undefined, today: string) => !!p && (!p.until || p.until >= today)
