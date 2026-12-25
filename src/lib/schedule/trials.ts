import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { studentNames } from '@/lib/student-groups/server'

// Trial lessons in the timetable (owner, 2026-12-25): a trial request with
// status «scheduled», a time and a tutor shows up as a one-off lesson in the
// tutor's schedule, the student's and the coordinator's. Set on the trial
// requests table as before. No length is stored: TRIAL_MINUTES.

export const TRIAL_MINUTES = 60

export interface TrialLesson { id: string; studentId: string; tutorId: string | null; start: string; end: string; studentName: string; tutorName: string | null }

export async function loadTrialLessons(filter: { tutorId?: string; studentId?: string }, now = new Date(), days = 14): Promise<TrialLesson[]> {
  const from = new Date(now.getTime() - TRIAL_MINUTES * 60000).toISOString()
  const to = new Date(now.getTime() + days * 86400000).toISOString()
  let q = createAdminClient().from('trial_requests').select('id, student_id, tutor_id, scheduled_at')
    .eq('status', 'scheduled').not('scheduled_at', 'is', null).gte('scheduled_at', from).lte('scheduled_at', to)
  if (filter.tutorId) q = q.eq('tutor_id', filter.tutorId)
  if (filter.studentId) q = q.eq('student_id', filter.studentId)
  const { data, error } = await q.order('scheduled_at').limit(500)
  if (error || !data?.length) return []
  const names = await studentNames([...new Set(data.flatMap(r => [r.student_id as string, r.tutor_id as string | null]).filter((x): x is string => !!x))])
  return data.map(r => {
    const start = new Date(r.scheduled_at as string)
    return {
      id: r.id as string,
      studentId: r.student_id as string,
      tutorId: (r.tutor_id as string | null) ?? null,
      start: start.toISOString(),
      end: new Date(start.getTime() + TRIAL_MINUTES * 60000).toISOString(),
      studentName: names.get(r.student_id as string)?.name ?? 'Student',
      tutorName: r.tutor_id ? names.get(r.tutor_id as string)?.name ?? null : null,
    }
  }).filter(t => t.end > now.toISOString())
}
