import 'server-only'
import { canUseSchoolCabinet, isSchoolStaff, toRole, type Role } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { isInTutorGroup, isSchoolStaffMember } from '@/lib/student-groups/server'
import { readStudentStatus, tutorMaySee, type StudentStatus } from '@/lib/school/student-status'

// Stage 6: who may see a student's map and record a lesson. Coordinators and
// admins: any student. A tutor: their main tutor's students (133,
// profiles.tutor_id), students whose trial request names them
// (trial_requests.tutor_id, 093) or who are in a group they teach (110) —
// never a student whose status is «left» (1b).

/** A student's main tutor and status. Before 133: none / not enrolled. */
export async function studentAssignment(studentId: string): Promise<{ tutorId: string | null; status: StudentStatus }> {
  const { data, error } = await createAdminClient()
    .from('profiles')
    .select('tutor_id, student_status')
    .eq('id', studentId)
    .maybeSingle()
  if (error || !data) return { tutorId: null, status: 'not_enrolled' }
  return { tutorId: (data.tutor_id as string | null) ?? null, status: readStudentStatus(data.student_status) }
}

export async function canTeachStudent(me: { role: Role; user: { id: string } }, studentId: string): Promise<boolean> {
  if (canUseSchoolCabinet(me.role)) return true
  if (me.role !== 'tutor') return false
  // A tutor who is no longer the school's (1c) loses school students.
  if (!(await isSchoolStaffMember(me.user.id))) return false
  const a = await studentAssignment(studentId)
  if (!tutorMaySee(a.status)) return false
  if (a.tutorId === me.user.id) return true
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
  /** The latest trial request's status; '' when they are only the main tutor's. */
  status: string
  scheduledAt: string | null
  createdAt: string
  /** This tutor is the student's main tutor (133). */
  main: boolean
  studentStatus: StudentStatus
}

/**
 * The tutor's students: their main tutor's students (133) and trial
 * requests naming them (latest per student), without students who left.
 * [] before 093.
 */
export async function assignedStudents(tutorId: string): Promise<AssignedStudent[]> {
  if (!(await isSchoolStaffMember(tutorId))) return []
  const admin = createAdminClient()
  const [{ data: trials }, { data: mains, error: mainError }] = await Promise.all([
    admin.from('trial_requests').select('student_id, status, scheduled_at, created_at').eq('tutor_id', tutorId).order('created_at', { ascending: false }),
    admin.from('profiles').select('id').eq('tutor_id', tutorId).eq('role', 'student'),
  ])
  const latest = new Map<string, { status: string; scheduled_at: string | null; created_at: string }>()
  for (const r of trials ?? []) if (!latest.has(r.student_id)) latest.set(r.student_id, r)
  const mainIds = new Set(mainError ? [] : (mains ?? []).map(p => p.id as string))
  const ids = [...new Set([...latest.keys(), ...mainIds])]
  if (!ids.length) return []

  let people: { id: string; full_name: string | null; student_status?: string | null }[] = []
  const withStatus = await admin.from('profiles').select('id, full_name, student_status').in('id', ids)
  if (withStatus.error) {
    // Before 133: no student_status.
    const plain = await admin.from('profiles').select('id, full_name').in('id', ids)
    people = (plain.data ?? []) as typeof people
  } else people = (withStatus.data ?? []) as typeof people
  const byId = new Map(people.map(p => [p.id, p]))

  const out: AssignedStudent[] = []
  for (const id of ids) {
    const studentStatus = readStudentStatus(byId.get(id)?.student_status)
    if (!tutorMaySee(studentStatus)) continue
    const t = latest.get(id)
    out.push({
      studentId: id,
      name: byId.get(id)?.full_name ?? null,
      status: t?.status ?? '',
      scheduledAt: t?.scheduled_at ?? null,
      createdAt: t?.created_at ?? '',
      main: mainIds.has(id),
      studentStatus,
    })
  }
  return out.sort((a, b) => Number(b.main) - Number(a.main) || (a.name ?? '').localeCompare(b.name ?? ''))
}

/** Whether this tutor is anyone's main tutor (the Students link). */
export async function hasMainStudents(tutorId: string): Promise<boolean> {
  if (!(await isSchoolStaffMember(tutorId))) return false
  const { count, error } = await createAdminClient()
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('tutor_id', tutorId)
  return !error && (count ?? 0) > 0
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
