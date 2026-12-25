'use server'

import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canInviteStudentsToSession } from '@/lib/auth/roles'
import { isOwnStudent } from '@/lib/session-invites/server'
import { createAdminClient } from '@/lib/supabase/admin'

// Live lesson for chosen students (107). Any host
// (canInviteStudentsToSession); the host of a running live session invites
// their own students only (trial requests + own groups, 109). Writes with the service role after the checks.

type Result = { ok: true } | { ok: false; error: string }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function hostedLiveSession(sessionId: string, hostId: string): Promise<boolean> {
  if (!UUID_RE.test(sessionId)) return false
  const { data } = await createAdminClient()
    .from('sessions')
    .select('id')
    .eq('id', sessionId)
    .eq('host_id', hostId)
    .is('student_id', null)
    .in('status', ['waiting', 'active', 'paused'])
    .maybeSingle()
  return !!data
}

export async function setSessionInvite(sessionId: string, studentId: string, invited: boolean): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canInviteStudentsToSession(me.role)) return { ok: false, error: 'Not allowed.' }
  if (!UUID_RE.test(studentId)) return { ok: false, error: 'Unknown student.' }
  if (!(await hostedLiveSession(sessionId, me.user.id))) return { ok: false, error: 'This session has ended.' }

  const admin = createAdminClient()
  if (!invited) {
    const { error } = await admin.from('session_invites').delete().eq('session_id', sessionId).eq('student_id', studentId)
    await admin.from('session_attendance').delete().eq('session_id', sessionId).eq('student_id', studentId)
    return error ? { ok: false, error: 'Could not cancel the invite.' } : { ok: true }
  }

  const { data: student } = await admin.from('profiles').select('role').eq('id', studentId).maybeSingle()
  if (student?.role !== 'student' || !(await isOwnStudent(me.user.id, studentId))) {
    return { ok: false, error: 'Unknown student.' }
  }
  const { error } = await admin
    .from('session_invites')
    .upsert({ session_id: sessionId, student_id: studentId, invited_by: me.user.id }, { onConflict: 'session_id,student_id', ignoreDuplicates: true })
  if (!error) await recordAttendance(sessionId, [studentId])
  return error ? { ok: false, error: 'Could not invite. Has migration 107 been applied?' } : { ok: true }
}

/** Invite every member of a group the host teaches (110). */
export async function inviteGroupToSession(sessionId: string, groupId: string): Promise<Result & { invited?: string[] }> {
  const me = await getCurrentProfile()
  if (!me || !canInviteStudentsToSession(me.role)) return { ok: false, error: 'Not allowed.' }
  if (!UUID_RE.test(groupId)) return { ok: false, error: 'Unknown group.' }
  if (!(await hostedLiveSession(sessionId, me.user.id))) return { ok: false, error: 'This session has ended.' }
  const admin = createAdminClient()
  const { data: group } = await admin
    .from('student_groups')
    .select('id, student_group_members(student_id, profiles(role))')
    .eq('id', groupId)
    .eq('tutor_id', me.user.id)
    .maybeSingle()
  if (!group) return { ok: false, error: 'Unknown group.' }
  type M = { student_id: string; profiles: { role: string } | null }
  const ids = ((group.student_group_members ?? []) as unknown as M[])
    .filter(m => m.profiles?.role === 'student')
    .map(m => m.student_id)
  if (!ids.length) return { ok: true, invited: [] }
  const { error } = await admin
    .from('session_invites')
    .upsert(ids.map(id => ({ session_id: sessionId, student_id: id, invited_by: me.user.id })), { onConflict: 'session_id,student_id', ignoreDuplicates: true })
  if (!error) await recordAttendance(sessionId, ids)
  return error ? { ok: false, error: 'Could not invite the group.' } : { ok: true, invited: ids }
}

/** Keep who was invited after the session is gone (145): a student who
 *  misses the lesson still gets its homework. Quiet before 145. */
async function recordAttendance(sessionId: string, studentIds: string[]) {
  const admin = createAdminClient()
  const { data: s } = await admin.from('sessions').select('lesson_id, host_id').eq('id', sessionId).maybeSingle()
  if (!s?.lesson_id) return
  const { error } = await admin.from('session_attendance').upsert(
    studentIds.map(id => ({ session_id: sessionId, student_id: id, lesson_id: s.lesson_id, host_id: s.host_id })),
    { onConflict: 'session_id,student_id', ignoreDuplicates: true },
  )
  if (error) console.warn('[session-invites] attendance not saved:', error.message)
}
