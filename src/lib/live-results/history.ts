import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { canUseSchoolCabinet, type Role } from '@/lib/auth/roles'
import { assignedStudents } from '@/lib/tutor/access'
import { loadTutorGroups } from '@/lib/student-groups/server'
import { groupSessions, sessionDetail, type ResultRow } from './history-core'

// Lesson history (2b): the live lessons this person hosted, from
// live_lesson_results (106). Read with the user's own client, so RLS
// (host / lesson owner) applies, and filtered to host_id = me.

const COLUMNS = 'session_id, lesson_id, activity_index, activity_title, mechanic_id, participant_id, participant_name, student_id, score, correct, incorrect, total, session_started_at, recorded_at'

/** Recent rows (enough for the latest lessons), grouped into sessions. */
export async function loadHistory(hostId: string, maxSessions = 50) {
  const supabase = await createClient()
  // Homework results (137, homework_id set) are not live lessons: left out (before 137 the filter fails → read all).
  const q = (live: boolean) => {
    const base = supabase.from('live_lesson_results').select(COLUMNS).eq('host_id', hostId)
    return (live ? base.is('homework_id', null) : base).order('recorded_at', { ascending: false }).limit(3000)
  }
  const first = await q(true)
  const { data, error } = first.error ? await q(false) : first
  if (error) return { sessions: [], titles: new Map<string, string>() }
  const rows = (data ?? []) as ResultRow[]
  const sessions = groupSessions(rows).slice(0, maxSessions)
  return { sessions, titles: await sessionTitles(rows) }
}

export async function loadSessionDetail(hostId: string, sessionId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('live_lesson_results')
    .select(COLUMNS)
    .eq('host_id', hostId)
    .eq('session_id', sessionId)
    .order('activity_index', { ascending: true })
  const rows = (data ?? []) as ResultRow[]
  if (error || rows.length === 0) return null
  const [summary] = groupSessions(rows)
  return { summary, detail: sessionDetail(rows), title: (await sessionTitles(rows)).get(sessionId) ?? '' }
}

/** session id → the lesson's title (or the activity's, for a single activity). */
async function sessionTitles(rows: ResultRow[]): Promise<Map<string, string>> {
  const lessonIds = [...new Set(rows.map(r => r.lesson_id).filter((x): x is string => !!x))]
  const lessonTitle = new Map<string, string>()
  if (lessonIds.length) {
    const { data } = await (await createClient()).from('lessons').select('id, title').in('id', lessonIds)
    for (const l of data ?? []) lessonTitle.set(l.id as string, l.title as string)
  }
  const out = new Map<string, string>()
  for (const r of rows) {
    if (out.has(r.session_id)) continue
    const t = r.lesson_id ? lessonTitle.get(r.lesson_id) : undefined
    out.set(r.session_id, t ?? (r.lesson_id ? 'Deleted lesson' : r.activity_title || 'Activity'))
  }
  return out
}

/**
 * Where a signed-in student's name links: school staff → the school page of
 * any student; a tutor → their own students only (trial requests + groups).
 */
export async function studentLinks(me: { role: Role; user: { id: string } }, studentIds: string[]): Promise<Map<string, string>> {
  const ids = [...new Set(studentIds)]
  const out = new Map<string, string>()
  if (!ids.length) return out
  if (canUseSchoolCabinet(me.role)) {
    for (const id of ids) out.set(id, `/school/students/${id}`)
    return out
  }
  const [assigned, groups] = await Promise.all([assignedStudents(me.user.id), loadTutorGroups(me.user.id)])
  const own = new Set([...assigned.map(a => a.studentId), ...groups.flatMap(g => g.members.map(m => m.id))])
  for (const id of ids) if (own.has(id)) out.set(id, `/tutor/students/${id}`)
  return out
}

