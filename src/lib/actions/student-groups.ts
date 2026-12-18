'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups, canUseSchoolCabinet } from '@/lib/auth/roles'
import { assignedStudents, canTeachStudent } from '@/lib/tutor/access'
import { createAdminClient } from '@/lib/supabase/admin'
import type { GroupMember } from '@/lib/student-groups/server'

// Student groups (109), admin only for now (canManageStudentGroups). Writes
// with the service role after checking the owner and the student.

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function me() {
  const profile = await getCurrentProfile()
  return profile && canManageStudentGroups(profile.role) ? profile : null
}

async function ownGroup(groupId: string, ownerId: string): Promise<boolean> {
  if (!UUID_RE.test(groupId)) return false
  const { data } = await createAdminClient()
    .from('student_groups').select('id').eq('id', groupId).eq('owner_id', ownerId).maybeSingle()
  return !!data
}

function cleanName(name: unknown): string | null {
  const n = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : ''
  return n && n.length <= 80 ? n : null
}

export async function createStudentGroup(name: string): Promise<Result<{ id: string }>> {
  const user = await me()
  if (!user) return { ok: false, error: 'Not allowed.' }
  const clean = cleanName(name)
  if (!clean) return { ok: false, error: 'Give the group a name (up to 80 characters).' }
  const { data, error } = await createAdminClient()
    .from('student_groups').insert({ owner_id: user.user.id, name: clean }).select('id').single()
  if (error || !data) return { ok: false, error: 'Could not create the group. Has migration 109 been applied?' }
  revalidatePath('/tutor/students')
  return { ok: true, id: data.id as string }
}

export async function renameStudentGroup(groupId: string, name: string): Promise<Result> {
  const user = await me()
  if (!user || !(await ownGroup(groupId, user.user.id))) return { ok: false, error: 'Not allowed.' }
  const clean = cleanName(name)
  if (!clean) return { ok: false, error: 'Give the group a name (up to 80 characters).' }
  const { error } = await createAdminClient().from('student_groups').update({ name: clean }).eq('id', groupId)
  if (error) return { ok: false, error: 'Could not rename the group.' }
  revalidatePath('/tutor/students')
  return { ok: true }
}

export async function deleteStudentGroup(groupId: string): Promise<Result> {
  const user = await me()
  if (!user || !(await ownGroup(groupId, user.user.id))) return { ok: false, error: 'Not allowed.' }
  const { error } = await createAdminClient().from('student_groups').delete().eq('id', groupId)
  if (error) return { ok: false, error: 'Could not delete the group.' }
  revalidatePath('/tutor/students')
  return { ok: true }
}

export async function setGroupMember(groupId: string, studentId: string, member: boolean): Promise<Result> {
  const user = await me()
  if (!user || !(await ownGroup(groupId, user.user.id))) return { ok: false, error: 'Not allowed.' }
  if (!UUID_RE.test(studentId)) return { ok: false, error: 'Unknown student.' }
  const admin = createAdminClient()
  if (!member) {
    const { error } = await admin.from('student_group_members').delete().eq('group_id', groupId).eq('student_id', studentId)
    if (error) return { ok: false, error: 'Could not remove the student.' }
  } else {
    const { data: p } = await admin.from('profiles').select('role').eq('id', studentId).maybeSingle()
    if (p?.role !== 'student' || !(await canTeachStudent(user, studentId))) return { ok: false, error: 'Unknown student.' }
    const { error } = await admin
      .from('student_group_members')
      .upsert({ group_id: groupId, student_id: studentId }, { onConflict: 'group_id,student_id', ignoreDuplicates: true })
    if (error) return { ok: false, error: 'Could not add the student.' }
  }
  revalidatePath('/tutor/students')
  return { ok: true }
}

/**
 * Students to add to one of your groups (the Students page only — the live
 * lesson's waiting room never searches): school staff search every student,
 * a tutor only their own. Up to 20, by name or email.
 */
export async function searchStudents(query: string): Promise<Result<{ students: GroupMember[] }>> {
  const user = await getCurrentProfile()
  if (!user || !canManageStudentGroups(user.role)) {
    return { ok: false, error: 'Not allowed.' }
  }
  const q = (typeof query === 'string' ? query : '').trim().slice(0, 60)
  if (q.length < 2) return { ok: true, students: [] }

  if (!canUseSchoolCabinet(user.role)) {
    const lower = q.toLowerCase()
    const mine = await assignedStudents(user.user.id)
    return {
      ok: true,
      students: mine
        .filter(s => (s.name ?? '').toLowerCase().includes(lower))
        .slice(0, 20)
        .map(s => ({ id: s.studentId, name: s.name ?? 'Student', email: null })),
    }
  }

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
  if (error) return { ok: false, error: 'Search failed.' }
  return {
    ok: true,
    students: (data ?? []).map(p => ({
      id: p.id as string,
      name: (p.full_name as string | null) || (p.email as string | null) || 'Student',
      email: (p.email as string | null) ?? null,
    })),
  }
}
