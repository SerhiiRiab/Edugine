import 'server-only'
import { canUseSchoolCabinet, type Role } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { isInTutorGroup } from '@/lib/student-groups/server'

// Stage 6: who may see a student's map and record a lesson. Coordinators and
// admins: any student. A tutor: students whose trial request names them
// (trial_requests.tutor_id, 093) or who are in a group they teach (110).

export async function canTeachStudent(me: { role: Role; user: { id: string } }, studentId: string): Promise<boolean> {
  if (canUseSchoolCabinet(me.role)) return true
  if (me.role !== 'tutor') return false
  const { data, error } = await createAdminClient()
    .from('trial_requests')
    .select('id')
    .eq('tutor_id', me.user.id)
    .eq('student_id', studentId)
    .limit(1)
  if (!error && (data?.length ?? 0) > 0) return true
  return isInTutorGroup(me.user.id, studentId)
}

export interface AssignedStudent {
  studentId: string
  name: string | null
  status: string
  scheduledAt: string | null
  createdAt: string
}

/** The tutor's students, latest request per student. [] before 093. */
export async function assignedStudents(tutorId: string): Promise<AssignedStudent[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('trial_requests')
    .select('student_id, status, scheduled_at, created_at')
    .eq('tutor_id', tutorId)
    .order('created_at', { ascending: false })
  if (error || !data?.length) return []
  const latest = new Map<string, (typeof data)[number]>()
  for (const r of data) if (!latest.has(r.student_id)) latest.set(r.student_id, r)
  const { data: people } = await admin.from('profiles').select('id, full_name').in('id', [...latest.keys()])
  const name = new Map((people ?? []).map(p => [p.id, p.full_name as string | null]))
  return [...latest.values()].map(r => ({
    studentId: r.student_id,
    name: name.get(r.student_id) ?? null,
    status: r.status,
    scheduledAt: r.scheduled_at,
    createdAt: r.created_at,
  }))
}

/** Tutors, coordinators and admins, for the coordinator's "Tutor" picker. */
export async function staffList(): Promise<{ id: string; name: string }[]> {
  const { data } = await createAdminClient()
    .from('profiles')
    .select('id, full_name, email, role')
    .in('role', ['tutor', 'coordinator', 'admin'])
    .order('full_name', { ascending: true })
    .limit(500)
  return (data ?? []).map(p => ({ id: p.id, name: (p.full_name as string | null) || (p.email as string | null) || p.id }))
}
