import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { missedSessions, type AttendanceRow, type HappenedSession } from './attendance-core'

// Live lessons a student was invited to but didn't join (145). Service role:
// session_attendance has no policies, and whether the lesson happened is read
// from everyone's results.

export interface MissedLesson { sessionId: string; lessonId: string; hostId: string | null; at: string }

/** null before 145. */
export async function loadMissedLessons(studentId: string): Promise<MissedLesson[] | null> {
  const admin = createAdminClient()
  const { data: invites, error } = await admin.from('session_attendance')
    .select('session_id, lesson_id, host_id, invited_at').eq('student_id', studentId).order('invited_at', { ascending: false }).limit(500)
  if (error) return null
  if (!invites?.length) return []
  const ids = invites.map(i => i.session_id as string)
  const { data: results } = await admin.from('live_lesson_results')
    .select('session_id, student_id, session_started_at, recorded_at').in('session_id', ids).is('homework_id', null).limit(20000)
  const happened = new Map<string, HappenedSession>()
  for (const r of results ?? []) {
    const id = r.session_id as string
    const at = (r.session_started_at ?? r.recorded_at) as string
    const h = happened.get(id) ?? { at, studentIds: new Set<string>() }
    if (at < h.at) h.at = at
    if (r.student_id) h.studentIds.add(r.student_id as string)
    happened.set(id, h)
  }
  return missedSessions(studentId, invites as AttendanceRow[], happened)
}

/** Was this student in this live lesson, or invited to it while it happened? → its lesson id. */
export async function lessonOfStudentSession(studentId: string, sessionId: string): Promise<string | null> {
  const admin = createAdminClient()
  const { data: mine } = await admin.from('live_lesson_results').select('lesson_id')
    .eq('session_id', sessionId).eq('student_id', studentId).is('homework_id', null).limit(1).maybeSingle()
  if (mine?.lesson_id) return mine.lesson_id as string
  const missed = await loadMissedLessons(studentId)
  return missed?.find(m => m.sessionId === sessionId)?.lessonId ?? null
}
