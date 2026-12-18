'use server'

import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canInviteStudentsToSession } from '@/lib/auth/roles'
import { canTeachStudent } from '@/lib/tutor/access'
import { createAdminClient } from '@/lib/supabase/admin'

// Live lesson for chosen students (107). Admin only for now
// (canInviteStudentsToSession); the host of a running live session invites
// students they may teach. Writes with the service role after the checks.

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
    return error ? { ok: false, error: 'Could not cancel the invite.' } : { ok: true }
  }

  const { data: student } = await admin.from('profiles').select('role').eq('id', studentId).maybeSingle()
  if (student?.role !== 'student' || !(await canTeachStudent(me, studentId))) {
    return { ok: false, error: 'Unknown student.' }
  }
  const { error } = await admin
    .from('session_invites')
    .upsert({ session_id: sessionId, student_id: studentId, invited_by: me.user.id }, { onConflict: 'session_id,student_id', ignoreDuplicates: true })
  return error ? { ok: false, error: 'Could not invite. Has migration 107 been applied?' } : { ok: true }
}
