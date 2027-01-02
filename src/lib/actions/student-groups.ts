'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups } from '@/lib/auth/roles'
import { isSchoolStaffId } from '@/lib/tutor/access'
import { createAdminClient } from '@/lib/supabase/admin'
import type { GroupMember } from '@/lib/student-groups/server'

// School student groups (109): only coordinators and admins create them, add
// students and name the tutor (canManageStudentGroups). Tutors never edit
// groups. Writes with the service role after the checks.

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function staff() {
  const profile = await getCurrentProfile()
  return profile && canManageStudentGroups(profile.role) ? profile : null
}

async function groupExists(groupId: string): Promise<boolean> {
  if (!UUID_RE.test(groupId)) return false
  const { data } = await createAdminClient().from('student_groups').select('id').eq('id', groupId).maybeSingle()
  return !!data
}

function cleanName(name: unknown): string | null {
  const n = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : ''
  return n && n.length <= 80 ? n : null
}

/** null = no tutor yet; otherwise one of the school's own staff (113) —
 *  or the group's current tutor, who may stay. */
async function validTutor(tutorId: string | null, current: string | null = null): Promise<boolean> {
  if (tutorId === null) return true
  if (!UUID_RE.test(tutorId)) return false
  if (tutorId === current) return true
  return isSchoolStaffId(tutorId)
}

function done() {
  revalidatePath('/school/groups')
  revalidatePath('/tutor/students')
}

export async function createStudentGroup(name: string, tutorId: string | null): Promise<Result<{ id: string }>> {
  const me = await staff()
  if (!me) return { ok: false, error: 'Немає доступу.' }
  const clean = cleanName(name)
  if (!clean) return { ok: false, error: 'Дайте групі назву (до 80 символів).' }
  if (!(await validTutor(tutorId))) return { ok: false, error: 'Оберіть викладача школи зі списку.' }
  const { data, error } = await createAdminClient()
    .from('student_groups').insert({ name: clean, tutor_id: tutorId, created_by: me.user.id }).select('id').single()
  if (error || !data) return { ok: false, error: 'Не вдалося створити групу. Міграцію 109 запущено?' }
  done()
  return { ok: true, id: data.id as string }
}

export async function renameStudentGroup(groupId: string, name: string): Promise<Result> {
  if (!(await staff()) || !(await groupExists(groupId))) return { ok: false, error: 'Немає доступу.' }
  const clean = cleanName(name)
  if (!clean) return { ok: false, error: 'Дайте групі назву (до 80 символів).' }
  const { error } = await createAdminClient().from('student_groups').update({ name: clean }).eq('id', groupId)
  if (error) return { ok: false, error: 'Не вдалося перейменувати групу.' }
  done()
  return { ok: true }
}

export async function setGroupTutor(groupId: string, tutorId: string | null): Promise<Result> {
  if (!(await staff()) || !(await groupExists(groupId))) return { ok: false, error: 'Немає доступу.' }
  const { data: cur } = await createAdminClient().from('student_groups').select('tutor_id').eq('id', groupId).maybeSingle()
  if (!(await validTutor(tutorId, (cur?.tutor_id as string | null) ?? null))) return { ok: false, error: 'Оберіть викладача школи зі списку.' }
  const { error } = await createAdminClient().from('student_groups').update({ tutor_id: tutorId }).eq('id', groupId)
  if (error) return { ok: false, error: 'Не вдалося змінити викладача.' }
  done()
  return { ok: true }
}

export async function deleteStudentGroup(groupId: string): Promise<Result> {
  if (!(await staff()) || !(await groupExists(groupId))) return { ok: false, error: 'Немає доступу.' }
  const { error } = await createAdminClient().from('student_groups').delete().eq('id', groupId)
  if (error) return { ok: false, error: 'Не вдалося видалити групу.' }
  done()
  return { ok: true }
}

export async function setGroupMember(groupId: string, studentId: string, member: boolean): Promise<Result> {
  if (!(await staff()) || !(await groupExists(groupId))) return { ok: false, error: 'Немає доступу.' }
  if (!UUID_RE.test(studentId)) return { ok: false, error: 'Невідомий студент.' }
  const admin = createAdminClient()
  if (!member) {
    const { error } = await admin.from('student_group_members').delete().eq('group_id', groupId).eq('student_id', studentId)
    if (error) return { ok: false, error: 'Не вдалося прибрати студента.' }
  } else {
    const { data: p } = await admin.from('profiles').select('role').eq('id', studentId).maybeSingle()
    if (p?.role !== 'student') return { ok: false, error: 'Невідомий студент.' }
    const { error } = await admin
      .from('student_group_members')
      .upsert({ group_id: groupId, student_id: studentId }, { onConflict: 'group_id,student_id', ignoreDuplicates: true })
    if (error) return { ok: false, error: 'Не вдалося додати студента.' }
  }
  done()
  return { ok: true }
}

/** Students to add to a group (coordinators / admins only): up to 20, by name or email. */
export async function searchStudents(query: string): Promise<Result<{ students: GroupMember[] }>> {
  if (!(await staff())) return { ok: false, error: 'Немає доступу.' }
  const q = (typeof query === 'string' ? query : '').trim().slice(0, 60)
  // PostgREST or() filter: keep only characters that can't break its syntax.
  const safe = q.replace(/[^\p{L}\p{N} @._+-]/gu, '')
  if (safe.length < 2) return { ok: true, students: [] }
  const { data, error } = await createAdminClient()
    .from('profiles')
    .select('id, full_name, email')
    .eq('role', 'student')
    .or(`full_name.ilike.%${safe}%,email.ilike.%${safe}%`)
    .order('full_name', { ascending: true })
    .limit(20)
  if (error) return { ok: false, error: 'Пошук не вдався.' }
  return {
    ok: true,
    students: (data ?? []).map(p => ({
      id: p.id as string,
      name: (p.full_name as string | null) || (p.email as string | null) || 'Student',
      email: (p.email as string | null) ?? null,
    })),
  }
}
