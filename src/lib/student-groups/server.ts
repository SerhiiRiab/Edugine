import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

// School student groups (109): coordinators / admins manage them; a group's
// tutor (tutor_id) sees it. Service-role reads; callers check who is asking.

export interface GroupMember {
  id: string
  name: string
  email: string | null
}

export interface StudentGroup {
  id: string
  name: string
  tutorId: string | null
  /** 134: the group's call link; undefined before the migration. */
  callLink?: string | null
  /** 150: the company the group belongs to; null = none / before 150. */
  companyId?: string | null
  members: GroupMember[]
}

/** A tutor counts for school students only while they are school staff (1c:
 *  «Disable access» unmarks them). Coordinators / admins always do. */
export async function isSchoolStaffMember(id: string): Promise<boolean> {
  const { data } = await createAdminClient().from('profiles').select('role, school_tutor').eq('id', id).maybeSingle()
  if (!data) return false
  return data.role === 'coordinator' || data.role === 'admin' || (data.role === 'tutor' && data.school_tutor === true)
}

type Row = { id: string; name: string; tutor_id: string | null; call_link?: string | null; company_id?: string | null; student_group_members: { student_id: string }[] }

async function withMembers(rows: Row[]): Promise<StudentGroup[]> {
  const ids = [...new Set(rows.flatMap(g => g.student_group_members.map(m => m.student_id)))]
  const people = await studentNames(ids)
  return rows.map(g => ({
    id: g.id,
    name: g.name,
    tutorId: g.tutor_id,
    companyId: g.company_id ?? null,
    callLink: g.call_link,
    members: g.student_group_members
      .map(m => people.get(m.student_id))
      .filter((p): p is GroupMember => !!p)
      .sort((a, b) => a.name.localeCompare(b.name)),
  }))
}

const GROUP_COLS_150 = 'id, name, tutor_id, call_link, company_id, student_group_members(student_id)'
const GROUP_COLS = 'id, name, tutor_id, call_link, student_group_members(student_id)'
const GROUP_COLS_OLD = 'id, name, tutor_id, student_group_members(student_id)'

/** Groups (all, or one tutor's) with the call link; without it before 134. */
async function selectGroups(tutorId?: string) {
  const admin = createAdminClient()
  const q = (cols: string) => {
    const base = admin.from('student_groups').select(cols).order('name', { ascending: true })
    return tutorId ? base.eq('tutor_id', tutorId) : base
  }
  const newest = await q(GROUP_COLS_150)
  if (!newest.error) return newest
  const first = await q(GROUP_COLS)
  return first.error ? q(GROUP_COLS_OLD) : first
}

/** Every group, for /school/groups. [] before 109. */
export async function loadAllGroups(): Promise<StudentGroup[]> {
  const { data, error } = await selectGroups()
  if (error || !data?.length) return []
  return withMembers(data as unknown as Row[])
}

/** The groups this tutor teaches, without students who left the school
 *  (1b: hidden from tutors). [] before 109. */
export async function loadTutorGroups(tutorId: string): Promise<StudentGroup[]> {
  if (!(await isSchoolStaffMember(tutorId))) return []
  const admin = createAdminClient()
  const { data, error } = await selectGroups(tutorId)
  if (error || !data?.length) return []
  const groups = await withMembers(data as unknown as Row[])
  const ids = [...new Set(groups.flatMap(g => g.members.map(m => m.id)))]
  if (!ids.length) return groups
  // Before 133 there is no student_status: nobody has left.
  const { data: left } = await admin.from('profiles').select('id').in('id', ids).eq('student_status', 'left')
  const gone = new Set((left ?? []).map(p => p.id as string))
  return gone.size ? groups.map(g => ({ ...g, members: g.members.filter(m => !gone.has(m.id)) })) : groups
}

/** Whether this tutor teaches a group the student is in. */
export async function isInTutorGroup(tutorId: string, studentId: string): Promise<boolean> {
  if (!(await isSchoolStaffMember(tutorId))) return false
  const { data, error } = await createAdminClient()
    .from('student_group_members')
    .select('group_id, student_groups!inner(tutor_id)')
    .eq('student_id', studentId)
    .eq('student_groups.tutor_id', tutorId)
    .limit(1)
  return !error && (data?.length ?? 0) > 0
}

/** Whether this tutor teaches any group (the Students link in the tutor menu). */
export async function hasTutorGroups(tutorId: string): Promise<boolean> {
  if (!(await isSchoolStaffMember(tutorId))) return false
  const { count, error } = await createAdminClient()
    .from('student_groups')
    .select('id', { count: 'exact', head: true })
    .eq('tutor_id', tutorId)
  return !error && (count ?? 0) > 0
}

/** id → name / email for these students (service role: emails are hidden). */
export async function studentNames(ids: string[]): Promise<Map<string, GroupMember>> {
  if (!ids.length) return new Map()
  const { data } = await createAdminClient()
    .from('profiles')
    .select('id, full_name, email')
    .in('id', ids)
  return new Map((data ?? []).map(p => [p.id as string, {
    id: p.id as string,
    name: (p.full_name as string | null) || (p.email as string | null) || 'Student',
    email: (p.email as string | null) ?? null,
  }]))
}
