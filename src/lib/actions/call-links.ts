'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups, toRole } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { canTeachStudent } from '@/lib/tutor/access'
import { isSchoolStaffMember } from '@/lib/student-groups/server'
import { cleanCallLink, hostCallLinks, type HostCallLink } from '@/lib/call-links'
import { studentCallLinkForSession } from '@/lib/call-links-server'

// Call links (134). A student's link: coordinators / admins and the
// student's own tutors (main, group, trial: canTeachStudent). A group's:
// coordinators / admins and the group's tutor. A one-off for a session: its
// host. Written with the service role after these checks.

type Result = { ok: true; url: string | null } | { ok: false; error: string }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const NO_MIGRATION = 'Run migration 134 first.'

export async function setStudentCallLink(studentId: string, raw: string): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !UUID_RE.test(studentId)) return { ok: false, error: 'Not allowed.' }
  const clean = cleanCallLink(raw)
  if (!clean.ok) return clean
  const admin = createAdminClient()
  const { data: p } = await admin.from('profiles').select('role').eq('id', studentId).maybeSingle()
  if (!p || toRole(p.role) !== 'student' || !(await canTeachStudent(me, studentId))) return { ok: false, error: 'Not allowed.' }
  const { error } = await admin.from('profiles').update({ call_link: clean.url }).eq('id', studentId)
  if (error) return { ok: false, error: /call_link|column/i.test(error.message) ? NO_MIGRATION : 'Could not save. Try again.' }
  revalidatePath(`/school/students/${studentId}`)
  revalidatePath(`/tutor/students/${studentId}`)
  return { ok: true, url: clean.url }
}

export async function setGroupCallLink(groupId: string, raw: string): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !UUID_RE.test(groupId)) return { ok: false, error: 'Not allowed.' }
  const clean = cleanCallLink(raw)
  if (!clean.ok) return clean
  const admin = createAdminClient()
  const { data: g } = await admin.from('student_groups').select('tutor_id').eq('id', groupId).maybeSingle()
  if (!g) return { ok: false, error: 'Group not found.' }
  const mine = g.tutor_id === me.user.id && (await isSchoolStaffMember(me.user.id))
  if (!canManageStudentGroups(me.role) && !mine) return { ok: false, error: 'Not allowed.' }
  const { error } = await admin.from('student_groups').update({ call_link: clean.url }).eq('id', groupId)
  if (error) return { ok: false, error: /call_link|column/i.test(error.message) ? NO_MIGRATION : 'Could not save. Try again.' }
  revalidatePath('/school/groups')
  revalidatePath('/tutor/students')
  return { ok: true, url: clean.url }
}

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

/** One-off link for this lesson only ('' clears it: students' own / groups' links again). */
export async function setSessionCallLink(sessionId: string, raw: string): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !(await hostedLiveSession(sessionId, me.user.id))) return { ok: false, error: 'This session has ended.' }
  const clean = cleanCallLink(raw)
  if (!clean.ok) return clean
  const admin = createAdminClient()
  const { error } = clean.url
    ? await admin
        .from('session_call_links')
        .upsert({ session_id: sessionId, url: clean.url, set_by: me.user.id, updated_at: new Date().toISOString() }, { onConflict: 'session_id' })
    : await admin.from('session_call_links').delete().eq('session_id', sessionId)
  if (error) return { ok: false, error: /session_call_links|relation/i.test(error.message) ? NO_MIGRATION : 'Could not save. Try again.' }
  return { ok: true, url: clean.url }
}

/** Which invited students have joined the session (signed in, by account). */
export async function sessionJoinedStudents(sessionId: string): Promise<string[]> {
  const me = await getCurrentProfile()
  if (!me || !(await hostedLiveSession(sessionId, me.user.id))) return []
  const { data } = await createAdminClient()
    .from('session_participants')
    .select('user_id')
    .eq('session_id', sessionId)
    .not('user_id', 'is', null)
  return [...new Set((data ?? []).map(r => r.user_id as string))]
}

/** The call links of this live lesson for its host (top bar «Call»): the
 *  one-off link, else the links the invited students see. */
export async function sessionCallLinksForHost(sessionId: string): Promise<HostCallLink[]> {
  if (!UUID_RE.test(sessionId)) return []
  const me = await getCurrentProfile()
  if (!me || !(await hostedLiveSession(sessionId, me.user.id))) return []
  const admin = createAdminClient()
  const [one, invites] = await Promise.all([
    admin.from('session_call_links').select('url').eq('session_id', sessionId).maybeSingle(),
    admin.from('session_invites').select('student_id').eq('session_id', sessionId),
  ])
  const sessionLink = one.error ? null : ((one.data?.url as string | null) ?? null)
  if (sessionLink) return hostCallLinks(sessionLink, [])
  const ids = [...new Set((invites.data ?? []).map(r => r.student_id as string))].slice(0, 40)
  if (!ids.length) return []
  const { data: people } = await admin.from('profiles').select('id, full_name').in('id', ids)
  const nameOf = new Map((people ?? []).map(p => [p.id as string, (p.full_name as string | null) || 'Student']))
  const students = await Promise.all(ids.map(async id => ({
    name: nameOf.get(id) ?? 'Student',
    link: await studentCallLinkForSession(sessionId, me.user.id, id),
  })))
  return hostCallLinks(null, students)
}
