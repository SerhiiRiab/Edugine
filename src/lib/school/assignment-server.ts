import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

// Not a server action (no 'use server'): callers check the role first.

/** Write the main tutor and log the change; shared with addStudentByStaff. */
export async function writeMainTutor(studentId: string, tutorId: string | null, changedBy: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = createAdminClient()
  const { data: cur, error: readError } = await admin.from('profiles').select('tutor_id').eq('id', studentId).maybeSingle()
  if (readError) return { ok: false, error: 'Run migration 133 first.' }
  const from = (cur?.tutor_id as string | null) ?? null
  if (from === tutorId) return { ok: true }
  const { error } = await admin.from('profiles').update({ tutor_id: tutorId }).eq('id', studentId)
  if (error) {
    console.error('[student-assignment] tutor not saved:', error.message)
    return { ok: false, error: 'Could not save. Try again.' }
  }
  const { error: logError } = await admin
    .from('student_tutor_changes')
    .insert({ student_id: studentId, from_tutor: from, to_tutor: tutorId, changed_by: changedBy })
  if (logError) console.error('[student-assignment] change not logged:', logError.message)
  return { ok: true }
}


export interface TutorChange {
  id: string
  from: string | null
  to: string | null
  by: string | null
  at: string
}

/** The card's block: main tutor, status, history of main-tutor changes.
 *  null before 133 (the block is then not shown). */
export async function loadStudentAssignment(studentId: string): Promise<{
  tutorId: string | null
  status: string | null
  changes: TutorChange[]
} | null> {
  const admin = createAdminClient()
  const { data, error } = await admin.from('profiles').select('tutor_id, student_status').eq('id', studentId).maybeSingle()
  if (error || !data) return null
  const { data: rows } = await admin
    .from('student_tutor_changes')
    .select('id, from_tutor, to_tutor, changed_by, changed_at')
    .eq('student_id', studentId)
    .order('changed_at', { ascending: false })
    .limit(50)
  const ids = [...new Set((rows ?? []).flatMap(r => [r.from_tutor, r.to_tutor, r.changed_by]).filter((x): x is string => !!x))]
  const { data: people } = ids.length
    ? await admin.from('profiles').select('id, full_name, email').in('id', ids)
    : { data: [] as { id: string; full_name: string | null; email: string | null }[] }
  const name = new Map((people ?? []).map(p => [p.id as string, (p.full_name as string | null) || (p.email as string | null) || 'Someone']))
  const nm = (id: string | null) => (id ? (name.get(id) ?? 'Deleted account') : null)
  return {
    tutorId: (data.tutor_id as string | null) ?? null,
    status: (data.student_status as string | null) ?? null,
    changes: (rows ?? []).map(r => ({
      id: r.id as string,
      from: nm(r.from_tutor as string | null),
      to: nm(r.to_tutor as string | null),
      by: nm(r.changed_by as string | null),
      at: r.changed_at as string,
    })),
  }
}
