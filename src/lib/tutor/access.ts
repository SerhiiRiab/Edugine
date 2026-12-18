import 'server-only'
import { canUseSchoolCabinet, isSchoolStaff, toRole, type Role } from '@/lib/auth/roles'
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

export interface StaffOption {
  id: string
  name: string
  /** false only for a kept current assignment of someone outside the school. */
  school: boolean
}

/**
 * The coordinator's "Tutor" picker (trial requests, groups): only the school's
 * own staff (113: coordinators, admins and tutors an admin marked
 * «Englobal»). `keep` = tutors already assigned somewhere on the page; they
 * stay listed (school: false) so an old assignment isn't lost on save.
 */
export async function staffList(keep: (string | null | undefined)[] = []): Promise<StaffOption[]> {
  const { data } = await createAdminClient()
    .from('profiles')
    .select('id, full_name, email, role, school_tutor')
    .in('role', ['tutor', 'coordinator', 'admin'])
    .order('full_name', { ascending: true })
    .limit(1000)
  const keepIds = new Set(keep.filter((id): id is string => !!id))
  const out: StaffOption[] = []
  for (const p of data ?? []) {
    const school = isSchoolStaff(toRole(p.role), p.school_tutor as boolean | null)
    if (!school && !keepIds.has(p.id as string)) continue
    const name = (p.full_name as string | null) || (p.email as string | null) || (p.id as string)
    out.push({ id: p.id as string, name: school ? name : `${name} (not Englobal)`, school })
  }
  return out
}

/** May this person be named as a trial request's or group's tutor? (113) */
export async function isSchoolStaffId(id: string): Promise<boolean> {
  const { data } = await createAdminClient().from('profiles').select('role, school_tutor').eq('id', id).maybeSingle()
  return !!data && isSchoolStaff(toRole(data.role), data.school_tutor as boolean | null)
}
