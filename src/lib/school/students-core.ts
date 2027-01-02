import type { MapState } from '@/lib/map/engine'
import { readStudentStatus, type StudentStatus } from './student-status'

// The coordinator's student list (/school/students): one row per student
// profile with a summary of their map, test and trial request. Pure, so it
// can be tested without a database.

export const MAP_STATES: MapState[] = ['knows', 'passive', 'border', 'fog', 'fading']

export interface StudentListInput {
  profiles: {
    id: string
    full_name: string | null
    email: string | null
    created_at: string
    /** 132: who of the staff added this student (school-added only). */
    added_by?: string | null
    added_at?: string | null
    invite_sent_at?: string | null
    /** 133: main tutor and status. */
    tutor_id?: string | null
    student_status?: string | null
  }[]
  /** student_cluster_states rows. */
  states: { student_id: string; cluster_code: string; state: string; provisional: boolean; updated_at: string }[]
  /** Self-paced sessions (sessions.student_id set). */
  sessions: { student_id: string; status: string; finished_at: string | null; created_at: string }[]
  /** trial_requests rows, any order. */
  trials: { student_id: string; status: string; tutor_id: string | null; created_at: string }[]
  /** profile id → display name, for tutors. */
  staffNames: Map<string, string>
  /** auth user id → last_sign_in_at (auth admin API). */
  lastSignIn?: Map<string, string | null>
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
  /** The main tutor (133), else the latest trial request's tutor. */
  tutor: string | null
  tutorId: string | null
  /** true when `tutor` comes from the trial request, not the main tutor. */
  tutorFromTrial: boolean
  status: StudentStatus
  lastActivity: string
  /** Added by the school (132): who and when, the invitation, first sign-in. */
  school: { addedBy: string | null; addedAt: string | null; inviteSentAt: string | null; lastSignInAt: string | null } | null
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
        tutorId: p.tutor_id ?? tr?.tutor_id ?? null,
        tutor: (() => {
          const id = p.tutor_id ?? tr?.tutor_id ?? null
          return id ? (input.staffNames.get(id) ?? null) : null
        })(),
        tutorFromTrial: !p.tutor_id && !!tr?.tutor_id,
        status: readStudentStatus(p.student_status),
        lastActivity,
        school: p.added_at || p.added_by
          ? {
              addedBy: p.added_by ? (input.staffNames.get(p.added_by) ?? null) : null,
              addedAt: p.added_at ?? null,
              inviteSentAt: p.invite_sent_at ?? null,
              lastSignInAt: input.lastSignIn?.get(p.id) ?? null,
            }
          : null,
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

// ── Students vs the funnel (owner, 2027-01-02) ─────────────────────────────
// «Студенти» = people who learn: a status other than «not enrolled yet», a
// group, or lessons of their own. Everyone else is in «Воронка».

export function isLearning(status: StudentStatus, inGroup: boolean, individual: boolean): boolean {
  return status !== 'not_enrolled' || inGroup || individual
}

export const FUNNEL_STAGES = ['registered', 'testing', 'map', 'trial_requested', 'trial_scheduled', 'trial_done', 'result', 'wants'] as const
export type FunnelStage = (typeof FUNNEL_STAGES)[number]

export const FUNNEL_STAGE_LABELS: Record<FunnelStage, string> = {
  registered: 'Зареєструвалися',
  testing: 'Проходять тест',
  map: 'Мають карту',
  trial_requested: 'Заявка на пробний',
  trial_scheduled: 'Пробний призначено',
  trial_done: 'Пробний проведено',
  result: 'Отримали результат',
  wants: 'Хочуть записатися / дзвінок',
}

/** The furthest step a person in the funnel has reached. */
export function funnelStage(
  row: Pick<StudentListRow, 'counts' | 'test' | 'trialStatus'>,
  result: 'sent' | 'opened' | 'enroll' | 'call' | 'handled' | null,
): FunnelStage {
  if (result === 'enroll' || result === 'call') return 'wants'
  if (result) return 'result'
  if (row.trialStatus === 'done') return 'trial_done'
  if (row.trialStatus === 'scheduled') return 'trial_scheduled'
  if (row.trialStatus === 'new' || row.trialStatus === 'contacted') return 'trial_requested'
  if (row.counts) return 'map'
  if (row.test === 'in_progress') return 'testing'
  return 'registered'
}
