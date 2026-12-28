import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { assignedStudents, studentAssignment } from '@/lib/tutor/access'
import { tutorMaySee } from '@/lib/school/student-status'
import { studentCallLinkForSession } from '@/lib/call-links-server'
import { isInTutorGroup, isSchoolStaffMember, loadTutorGroups, studentNames } from '@/lib/student-groups/server'

// Live lesson for chosen students (107). Reads with the service role; every
// caller checks who is asking first.

export interface InviteOption {
  id: string
  name: string
  email: string | null
}

export interface InviteGroup {
  id: string
  name: string
  memberIds: string[]
}

/**
 * What the host may invite: only the groups they teach (109/110) and their
 * own students — trial requests that name them plus those groups' members.
 * Never every student in the school (owner's rule, 2026-12-18).
 */
export async function loadInviteOptions(me: { user: { id: string } }): Promise<{ groups: InviteGroup[]; students: InviteOption[] }> {
  const [groups, assigned] = await Promise.all([loadTutorGroups(me.user.id), assignedStudents(me.user.id)])
  const byId = new Map<string, InviteOption>()
  for (const g of groups) for (const m of g.members) byId.set(m.id, m)
  const missing = assigned.filter(a => !byId.has(a.studentId)).map(a => a.studentId)
  for (const [id, p] of await studentNames(missing)) byId.set(id, p)
  return {
    groups: groups.map(g => ({ id: g.id, name: g.name, memberIds: g.members.map(m => m.id) })),
    students: [...byId.values()].sort((a, b) => a.name.localeCompare(b.name)),
  }
}

/** Whether the student is one of this host's own (main tutor, trial request
 *  or a group they teach), and hasn't left the school. */
export async function isOwnStudent(hostId: string, studentId: string): Promise<boolean> {
  if (!(await isSchoolStaffMember(hostId))) return false
  const a = await studentAssignment(studentId)
  if (!tutorMaySee(a.status)) return false
  if (a.tutorId === hostId) return true
  const { data: trial } = await createAdminClient()
    .from('trial_requests').select('id').eq('tutor_id', hostId).eq('student_id', studentId).limit(1)
  return (trial?.length ?? 0) > 0 || (await isInTutorGroup(hostId, studentId))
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
  /** Zoom / Meet link for this lesson (134), null when none. */
  callLink: string | null
}

/** Live sessions a student is invited to and that are still running. [] before 107. */
export async function loadLiveInvites(studentId: string): Promise<LiveInvite[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('session_invites')
    .select('created_at, sessions(id, code, status, host_id, lessons(title), content_sets(title))')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .limit(20)
  if (error || !data?.length) return []
  type Row = {
    sessions: {
      id: string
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
    // One teacher runs one lesson: their newest invitation only (rows come newest first).
    .filter((s, i, all) => all.findIndex(x => x.host_id === s.host_id) === i)
  if (!live.length) return []
  const { data: hosts } = await admin.from('profiles').select('id, full_name').in('id', [...new Set(live.map(s => s.host_id))])
  const hostName = new Map((hosts ?? []).map(h => [h.id, (h.full_name as string | null) ?? null]))
  const links = await Promise.all(live.map(s => studentCallLinkForSession(s.id, s.host_id, studentId).catch(() => null)))
  return live.map((s, i) => ({
    code: s.code,
    title: s.lessons?.title ?? s.content_sets?.title ?? 'Урок',
    hostName: hostName.get(s.host_id) ?? null,
    status: s.status as LiveInvite['status'],
    callLink: links[i],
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
