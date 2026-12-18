import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { canUseSchoolCabinet, type Role } from '@/lib/auth/roles'
import { assignedStudents } from '@/lib/tutor/access'

// Live lesson for chosen students (107). Reads with the service role; every
// caller checks who is asking first.

export interface InviteOption {
  id: string
  name: string
  email: string | null
}

/** Students this person may invite: school staff any student, a tutor theirs. */
export async function loadInviteOptions(me: { role: Role; user: { id: string } }): Promise<InviteOption[]> {
  if (!canUseSchoolCabinet(me.role)) {
    const mine = await assignedStudents(me.user.id)
    return mine
      .map(s => ({ id: s.studentId, name: s.name ?? 'Student', email: null }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }
  const { data } = await createAdminClient()
    .from('profiles')
    .select('id, full_name, email')
    .eq('role', 'student')
    .not('full_name', 'is', null)
    .order('full_name', { ascending: true })
    .limit(1000)
  return (data ?? []).map(p => ({
    id: p.id,
    name: (p.full_name as string | null) ?? 'Student',
    email: (p.email as string | null) ?? null,
  }))
}

/** Student ids invited to a session. [] before 107. */
export async function loadSessionInvites(sessionId: string): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from('session_invites')
    .select('student_id')
    .eq('session_id', sessionId)
  if (error) return []
  return (data ?? []).map(r => r.student_id as string)
}

export interface LiveInvite {
  code: string
  title: string
  hostName: string | null
  status: 'waiting' | 'active' | 'paused'
}

/** Live sessions a student is invited to and that are still running. [] before 107. */
export async function loadLiveInvites(studentId: string): Promise<LiveInvite[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('session_invites')
    .select('created_at, sessions(code, status, host_id, lessons(title), content_sets(title))')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .limit(20)
  if (error || !data?.length) return []
  type Row = {
    sessions: {
      code: string
      status: string
      host_id: string
      lessons: { title: string } | null
      content_sets: { title: string } | null
    } | null
  }
  const live = (data as unknown as Row[])
    .map(r => r.sessions)
    .filter((s): s is NonNullable<Row['sessions']> => !!s && ['waiting', 'active', 'paused'].includes(s.status))
  if (!live.length) return []
  const { data: hosts } = await admin.from('profiles').select('id, full_name').in('id', [...new Set(live.map(s => s.host_id))])
  const hostName = new Map((hosts ?? []).map(h => [h.id, (h.full_name as string | null) ?? null]))
  return live.map(s => ({
    code: s.code,
    title: s.lessons?.title ?? s.content_sets?.title ?? 'Урок',
    hostName: hostName.get(s.host_id) ?? null,
    status: s.status as LiveInvite['status'],
  }))
}

/** Whether this student is invited to this session. */
export async function isInvitedToSession(sessionId: string, studentId: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from('session_invites')
    .select('session_id')
    .eq('session_id', sessionId)
    .eq('student_id', studentId)
    .maybeSingle()
  return !error && !!data
}
