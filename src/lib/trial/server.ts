import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { OPEN_WISH_STATUSES } from '@/lib/wishes/types'
import { cleanTimes, OPEN_STATUSES, type ContactMethod, type OwnTrialRequest, type TrialStatus, type TrialTime } from './types'

/** The student's open request (new / contacted / scheduled), if any.
 *  null also when 091 isn't applied yet. */
export async function loadOwnTrialRequest(studentId: string): Promise<OwnTrialRequest | null> {
  const { data, error } = await createAdminClient()
    .from('trial_requests')
    .select('status, contact_method, contact, scheduled_at, created_at')
    .eq('student_id', studentId)
    .in('status', OPEN_STATUSES)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error || !data) return null
  return {
    status: data.status as TrialStatus,
    contactMethod: data.contact_method as ContactMethod,
    contact: data.contact,
    scheduledAt: data.scheduled_at,
    createdAt: data.created_at,
  }
}

export interface TrialRequestRow {
  id: string
  studentId: string
  studentName: string | null
  studentEmail: string | null
  goals: string[]
  contactMethod: ContactMethod
  contact: string
  times: TrialTime[]
  note: string | null
  nextSteps: string[]
  status: TrialStatus
  scheduledAt: string | null
  staffNote: string | null
  handledBy: string | null
  tutorId: string | null
  /** Open learning wishes (121, 122): topic code + the lesson asked for, if any. */
  wishes: { code: string; lesson: string | null }[]
  createdAt: string
}

/** All requests for the school cabinet, open ones first. Caller checks the role. */
export async function loadTrialRequests(): Promise<TrialRequestRow[] | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('trial_requests')
    .select('id, student_id, contact_method, contact, preferred_times, note, next_steps, status, scheduled_at, staff_note, handled_by, tutor_id, created_at')
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) return null
  const ids = [...new Set((data ?? []).flatMap(r => [r.student_id, r.handled_by].filter(Boolean) as string[]))]
  const { data: people } = ids.length
    ? await admin.from('profiles').select('id, full_name, email, goals').in('id', ids)
    : { data: [] as { id: string; full_name: string | null; email: string | null; goals: string[] | null }[] }
  const who = new Map((people ?? []).map(p => [p.id, p]))
  const studentIds = [...new Set((data ?? []).map(r => r.student_id as string))]
  const { data: wishRows } = studentIds.length
    ? await admin.from('learning_wishes').select('student_id, cluster_code, lessons(title)').in('student_id', studentIds).in('status', OPEN_WISH_STATUSES)
    : { data: [] as { student_id: string; cluster_code: string; lessons: unknown }[] }
  const wishes = new Map<string, { code: string; lesson: string | null }[]>()
  for (const w of (wishRows ?? []) as { student_id: string; cluster_code: string; lessons: { title: string } | { title: string }[] | null }[]) {
    const l = Array.isArray(w.lessons) ? w.lessons[0] : w.lessons
    wishes.set(w.student_id, [...(wishes.get(w.student_id) ?? []), { code: w.cluster_code, lesson: l?.title ?? null }])
  }
  const rank = (s: string) => (OPEN_STATUSES as string[]).includes(s) ? 0 : 1
  return (data ?? [])
    .map(r => ({
      id: r.id,
      studentId: r.student_id,
      studentName: who.get(r.student_id)?.full_name ?? null,
      studentEmail: who.get(r.student_id)?.email ?? null,
      goals: who.get(r.student_id)?.goals ?? [],
      contactMethod: r.contact_method as ContactMethod,
      contact: r.contact,
      times: cleanTimes(r.preferred_times),
      note: r.note,
      nextSteps: r.next_steps ?? [],
      status: r.status as TrialStatus,
      scheduledAt: r.scheduled_at,
      staffNote: r.staff_note,
      handledBy: r.handled_by ? (who.get(r.handled_by)?.full_name ?? who.get(r.handled_by)?.email ?? null) : null,
      tutorId: (r as { tutor_id?: string | null }).tutor_id ?? null,
      wishes: wishes.get(r.student_id) ?? [],
      createdAt: r.created_at,
    }))
    .sort((a, b) => rank(a.status) - rank(b.status))
}
