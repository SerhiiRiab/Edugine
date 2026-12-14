import type { MapState } from '@/lib/map/engine'

// The coordinator's student list (/school/students): one row per student
// profile with a summary of their map, test and trial request. Pure, so it
// can be tested without a database.

export const MAP_STATES: MapState[] = ['knows', 'passive', 'border', 'fog', 'fading']

export interface StudentListInput {
  profiles: { id: string; full_name: string | null; email: string | null; created_at: string }[]
  /** student_cluster_states rows. */
  states: { student_id: string; cluster_code: string; state: string; provisional: boolean; updated_at: string }[]
  /** Self-paced sessions (sessions.student_id set). */
  sessions: { student_id: string; status: string; finished_at: string | null; created_at: string }[]
  /** trial_requests rows, any order. */
  trials: { student_id: string; status: string; tutor_id: string | null; created_at: string }[]
  /** profile id → display name, for tutors. */
  staffNames: Map<string, string>
}

export interface StudentListRow {
  id: string
  name: string | null
  email: string | null
  registeredAt: string
  counts: Record<MapState, number> | null
  provisional: number
  mapUpdatedAt: string | null
  test: 'finished' | 'in_progress' | 'none'
  testFinishedAt: string | null
  trialStatus: string | null
  tutor: string | null
  lastActivity: string
}

const latest = (a: string | null, b: string | null) => (!a ? b : !b ? a : a > b ? a : b)

export function buildStudentRows(input: StudentListInput): StudentListRow[] {
  const byStudent = <T extends { student_id: string }>(rows: T[]) => {
    const m = new Map<string, T[]>()
    for (const r of rows) {
      const list = m.get(r.student_id)
      if (list) list.push(r)
      else m.set(r.student_id, [r])
    }
    return m
  }
  const states = byStudent(input.states)
  const sessions = byStudent(input.sessions)
  const trials = byStudent(input.trials)

  return input.profiles
    .map(p => {
      const st = states.get(p.id) ?? []
      const counts = st.length ? Object.fromEntries(MAP_STATES.map(s => [s, 0])) as Record<MapState, number> : null
      let mapUpdatedAt: string | null = null
      for (const s of st) {
        if (counts && (MAP_STATES as string[]).includes(s.state)) counts[s.state as MapState]++
        mapUpdatedAt = latest(mapUpdatedAt, s.updated_at)
      }

      const ss = sessions.get(p.id) ?? []
      const finished = ss.filter(s => s.status === 'finished')
      const testFinishedAt = finished.reduce<string | null>((m, s) => latest(m, s.finished_at ?? s.created_at), null)
      const test = finished.length ? 'finished' : ss.length ? 'in_progress' : 'none'

      const tr = (trials.get(p.id) ?? []).slice().sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0]

      const lastActivity = [p.created_at, mapUpdatedAt, testFinishedAt, tr?.created_at ?? null, ...ss.map(s => s.created_at)]
        .reduce<string | null>(latest, null) ?? p.created_at

      return {
        id: p.id,
        name: p.full_name,
        email: p.email,
        registeredAt: p.created_at,
        counts,
        provisional: st.filter(s => s.provisional).length,
        mapUpdatedAt,
        test,
        testFinishedAt,
        trialStatus: tr?.status ?? null,
        tutor: tr?.tutor_id ? (input.staffNames.get(tr.tutor_id) ?? null) : null,
        lastActivity,
      } satisfies StudentListRow
    })
    .sort((a, b) => (a.lastActivity < b.lastActivity ? 1 : a.lastActivity > b.lastActivity ? -1 : 0))
}

/** Case-insensitive match on name or email. */
export function filterStudents(rows: StudentListRow[], q: string, withMapOnly: boolean): StudentListRow[] {
  const needle = q.trim().toLowerCase()
  return rows.filter(r =>
    (!withMapOnly || r.counts !== null) &&
    (!needle || (r.name ?? '').toLowerCase().includes(needle) || (r.email ?? '').toLowerCase().includes(needle)),
  )
}
