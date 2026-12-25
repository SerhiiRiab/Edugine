// Weekly timetable (146): pure rules. Times are Kyiv wall-clock times.

export const TZ = 'Europe/Kyiv'
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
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
  /** 148: moved, the new date not known yet («Перенесено, нову дату повідомимо»); no Start. */
  cancelled?: boolean
  /** 148: moved — the original start (ISO). */
  movedFrom?: string
  reason?: string | null
}

/** One date changed (148). */
export interface DateChange {
  slotId: string
  date: string
  cancelled: boolean
  movedOn: string | null
  movedStart: string | null
  movedEnd: string | null
  reason?: string | null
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

/** null = fine; else what is wrong with a move (English, staff UI). */
export function moveProblem(m: { date: string; startTime: string; endTime: string }, now: Date): string | null {
  if (!DATE_RE.test(m.date)) return 'Pick the new date.'
  if (!TIME_RE.test(m.startTime) || !TIME_RE.test(m.endTime)) return 'Times must be like 15:00.'
  if (hhmm(m.endTime) <= hhmm(m.startTime)) return 'The end must be after the start.'
  if (kyivToUtc(m.date, m.endTime) <= now) return 'The new time is already over.'
  return null
}

/**
 * Apply cancellations and moves to the lessons of the coming days. A moved
 * lesson takes its new time (and is listed by it); one moved into the window
 * from a date outside it is added. Lessons over by `now` are dropped.
 */
export function applyChanges(slots: Slot[], occ: Occurrence[], changes: DateChange[], now: Date, days = 14): Occurrence[] {
  const byKey = new Map(changes.map(c => [`${c.slotId}:${c.date}`, c]))
  const slotById = new Map(slots.map(s => [s.id, s]))
  const out: Occurrence[] = []
  const seen = new Set<string>()
  const moved = (o: Occurrence, c: DateChange): Occurrence => ({
    ...o, start: kyivToUtc(c.movedOn!, c.movedStart!).toISOString(), end: kyivToUtc(c.movedOn!, c.movedEnd!).toISOString(), movedFrom: o.start, reason: c.reason ?? null,
  })
  for (const o of occ) {
    const key = `${o.slotId}:${o.date}`
    seen.add(key)
    const c = byKey.get(key)
    if (!c) out.push(o)
    else if (c.cancelled) out.push({ ...o, cancelled: true, reason: c.reason ?? null })
    else if (c.movedOn && c.movedStart && c.movedEnd) out.push(moved(o, c))
    else out.push(o)
  }
  const today = kyivDate(now)
  const last = addDays(today, days - 1)
  for (const c of changes) {
    const key = `${c.slotId}:${c.date}`
    if (seen.has(key) || c.cancelled || !c.movedOn || !c.movedStart || !c.movedEnd) continue
    if (c.movedOn < today || c.movedOn > last) continue
    const s = slotById.get(c.slotId)
    if (!s) continue
    out.push(moved({ slotId: c.slotId, date: c.date, start: kyivToUtc(c.date, s.startTime).toISOString(), end: kyivToUtc(c.date, s.endTime).toISOString() }, c))
  }
  const nowIso = now.toISOString()
  return out.filter(o => o.end > nowIso).sort((a, b) => a.start.localeCompare(b.start))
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
    if (!DATE_RE.test(i.once)) return 'Pick the date of the lesson.'
  } else if (!Array.isArray(i.weekdays) || i.weekdays.length === 0) return 'Pick at least one day.'
  if (!i.once && i.weekdays.some(w => !Number.isInteger(w) || w < 1 || w > 7)) return 'Unknown day.'
  if (!TIME_RE.test(i.startTime) || !TIME_RE.test(i.endTime)) return 'Times must be like 15:00.'
  if (hhmm(i.endTime) <= hhmm(i.startTime)) return 'The end must be after the start.'
  if (i.startsOn && !DATE_RE.test(i.startsOn)) return 'The start date must be a date.'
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
