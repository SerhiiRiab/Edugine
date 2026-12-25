// Pure grouping of live_lesson_results rows (106) into lessons held (2b).
// No I/O — tested in history-core.test.ts.

export interface ResultRow {
  session_id: string
  lesson_id: string | null
  activity_index: number
  activity_title: string
  mechanic_id: string | null
  participant_id: string
  participant_name: string
  student_id: string | null
  score: number
  correct: number | null
  incorrect: number | null
  total: number | null
  session_started_at: string | null
  recorded_at: string
}

export interface HistoryParticipant {
  id: string
  name: string
  /** Set when a signed-in student played; null = guest. */
  studentId: string | null
  score: number
  correct: number
  total: number
}

export interface HistorySession {
  sessionId: string
  lessonId: string | null
  /** When it started (or the first saved result). */
  at: string
  activityCount: number
  participants: HistoryParticipant[]
}

/** Sessions newest first, participants by score (then name). */
export function groupSessions(rows: ResultRow[]): HistorySession[] {
  const bySession = new Map<string, ResultRow[]>()
  for (const r of rows) {
    const list = bySession.get(r.session_id)
    if (list) list.push(r)
    else bySession.set(r.session_id, [r])
  }
  const sessions: HistorySession[] = []
  for (const [sessionId, list] of bySession) {
    const people = new Map<string, HistoryParticipant>()
    let at = list[0].session_started_at ?? list[0].recorded_at
    for (const r of list) {
      const t = r.session_started_at ?? r.recorded_at
      if (t < at) at = t
      const p = people.get(r.participant_id) ?? {
        id: r.participant_id, name: r.participant_name, studentId: r.student_id, score: 0, correct: 0, total: 0,
      }
      p.score += r.score
      p.correct += r.correct ?? 0
      p.total += r.total ?? 0
      if (!p.studentId && r.student_id) p.studentId = r.student_id
      people.set(r.participant_id, p)
    }
    sessions.push({
      sessionId,
      lessonId: list.find(r => r.lesson_id)?.lesson_id ?? null,
      at,
      activityCount: new Set(list.map(r => r.activity_index)).size,
      participants: [...people.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)),
    })
  }
  return sessions.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
}

export interface SessionActivity {
  index: number
  title: string
  mechanicId: string | null
}

export interface SessionCell {
  score: number
  correct: number | null
  total: number | null
}

export interface SessionDetail {
  activities: SessionActivity[]
  participants: (HistoryParticipant & { cells: Record<number, SessionCell> })[]
}

/** One session as a table: participants × activities (activity order). */
export function sessionDetail(rows: ResultRow[]): SessionDetail {
  const activities = new Map<number, SessionActivity>()
  for (const r of rows) {
    if (!activities.has(r.activity_index)) {
      activities.set(r.activity_index, { index: r.activity_index, title: r.activity_title, mechanicId: r.mechanic_id })
    }
  }
  const [summary] = groupSessions(rows)
  const cells = new Map<string, Record<number, SessionCell>>()
  for (const r of rows) {
    const c = cells.get(r.participant_id) ?? {}
    c[r.activity_index] = { score: r.score, correct: r.correct, total: r.total }
    cells.set(r.participant_id, c)
  }
  return {
    activities: [...activities.values()].sort((a, b) => a.index - b.index),
    participants: (summary?.participants ?? []).map(p => ({ ...p, cells: cells.get(p.id) ?? {} })),
  }
}

/** "7/10" or "" when the activity keeps no right/wrong count. */
export function correctLabel(correct: number | null, total: number | null): string {
  return correct !== null && total ? `${correct}/${total}` : ''
}

/** Staff date + time, Kyiv time (the school's). */
export function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Kyiv' })
}

/** Student date + time in Ukrainian, Kyiv time. */
export function formatWhenUk(iso: string): string {
  return new Date(iso).toLocaleString('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })
}

export interface StudentLesson {
  sessionId: string
  at: string
  lessonId: string | null
  activities: { index: number; title: string; score: number; correct: number | null; total: number | null }[]
  correct: number
  total: number
}

/**
 * A student's own rows → their lessons, newest first. If they joined one
 * lesson twice (a reload, another device), each activity keeps the latest
 * saved result.
 */
export function studentLessons(rows: ResultRow[]): StudentLesson[] {
  const bySession = new Map<string, ResultRow[]>()
  for (const r of rows) {
    const list = bySession.get(r.session_id)
    if (list) list.push(r)
    else bySession.set(r.session_id, [r])
  }
  const out: StudentLesson[] = []
  for (const [sessionId, list] of bySession) {
    const latest = new Map<number, ResultRow>()
    let at = list[0].session_started_at ?? list[0].recorded_at
    for (const r of list) {
      const t = r.session_started_at ?? r.recorded_at
      if (t < at) at = t
      const prev = latest.get(r.activity_index)
      if (!prev || r.recorded_at > prev.recorded_at) latest.set(r.activity_index, r)
    }
    const activities = [...latest.values()]
      .sort((a, b) => a.activity_index - b.activity_index)
      .map(r => ({ index: r.activity_index, title: r.activity_title, score: r.score, correct: r.correct, total: r.total }))
    out.push({
      sessionId,
      at,
      lessonId: list.find(r => r.lesson_id)?.lesson_id ?? null,
      activities,
      correct: activities.reduce((n, a) => n + (a.correct ?? 0), 0),
      total: activities.reduce((n, a) => n + (a.total ?? 0), 0),
    })
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
}

export interface SessionSummary {
  /** Share right across the class, 0–100; null when nothing was counted. */
  classPercent: number | null
  /** The activity with the lowest share right (only counted ones). */
  hardest: { index: number; title: string; percent: number } | null
  /** Students under the threshold, weakest first (max 3). */
  struggling: { id: string; name: string; percent: number }[]
}

/**
 * The few lines a tutor reads after a lesson: how the class did, which
 * activity was hardest, who needs attention (< threshold % right).
 */
export function sessionSummary(detail: SessionDetail, threshold = 60): SessionSummary {
  const pct = (c: number, t: number) => Math.round((c / t) * 100)
  let hardest: SessionSummary['hardest'] = null
  for (const a of detail.activities) {
    let c = 0, t = 0
    for (const p of detail.participants) {
      const cell = p.cells[a.index]
      if (cell?.total) { c += cell.correct ?? 0; t += cell.total }
    }
    if (!t) continue
    const percent = pct(c, t)
    if (!hardest || percent < hardest.percent) hardest = { index: a.index, title: a.title, percent }
  }
  const counted = detail.participants.filter(p => p.total > 0)
  const c = counted.reduce((n, p) => n + p.correct, 0)
  const t = counted.reduce((n, p) => n + p.total, 0)
  return {
    classPercent: t ? pct(c, t) : null,
    hardest: hardest && hardest.percent < 100 ? hardest : null,
    struggling: counted
      .map(p => ({ id: p.id, name: p.name, percent: pct(p.correct, p.total) }))
      .filter(p => p.percent < threshold)
      .sort((a, b) => a.percent - b.percent)
      .slice(0, 3),
  }
}

/**
 * «Мої уроки» (owner, 2026-12-25): one row per lesson. Entries are newest
 * first; the newest one the student was in wins over a missed one, and
 * `times` counts how often they were in it.
 */
export function onePerLesson<T extends { lessonId: string | null; missed?: boolean }>(entries: T[]): (T & { times: number })[] {
  const out: (T & { times: number })[] = []
  const byLesson = new Map<string, number>()
  for (const e of entries) {
    if (!e.lessonId) { out.push({ ...e, times: e.missed ? 0 : 1 }); continue }
    const at = byLesson.get(e.lessonId)
    if (at === undefined) {
      byLesson.set(e.lessonId, out.length)
      out.push({ ...e, times: e.missed ? 0 : 1 })
      continue
    }
    const kept = out[at]
    if (e.missed) continue
    if (kept.missed) out[at] = { ...e, times: 1 }
    else kept.times++
  }
  return out
}
