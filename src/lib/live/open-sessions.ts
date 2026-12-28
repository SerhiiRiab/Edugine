import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

// A host's live lessons still open (owner, 2026-12-28: a teacher who left the
// host page could neither find nor end the lesson, started another one, and
// the students got two invitations). Starting the same lesson again goes
// back to the open one; starting another ends the old ones nobody joined. Service role; callers pass the signed-in host.

type Admin = ReturnType<typeof createAdminClient>

const OPEN = ['waiting', 'active', 'paused']

export interface OpenHostSession {
  id: string
  code: string
  status: string
  title: string
  startedAt: string
  lessonId: string | null
  setId: string | null
}

/** The host's open live sessions (never a student's self-paced one), newest first. */
export async function openHostSessions(hostId: string, admin: Admin = createAdminClient()): Promise<OpenHostSession[]> {
  const { data } = await admin.from('sessions')
    .select('id, code, status, created_at, lesson_id, set_id, lessons(title), content_sets(title)')
    .eq('host_id', hostId).is('student_id', null).in('status', OPEN)
    .order('created_at', { ascending: false }).limit(10)
  type Row = { id: string; code: string; status: string; created_at: string; lesson_id: string | null; set_id: string | null; lessons: { title: string | null } | null; content_sets: { title: string | null } | null }
  return ((data ?? []) as unknown as Row[]).map(r => ({
    id: r.id, code: r.code, status: r.status, startedAt: r.created_at, lessonId: r.lesson_id, setId: r.set_id,
    title: r.lessons?.title || r.content_sets?.title || 'Live lesson',
  }))
}

/**
 * Before a new start: the open session of this same lesson (or activity) to
 * go back to, after ending the host's other open ones nobody joined
 * (`closeOthers`). null = start a new one.
 */
export async function reuseOrCloseOpen(hostId: string, target: { lessonId?: string; setId?: string }, admin: Admin = createAdminClient(), closeOthers = true): Promise<string | null> {
  const open = await openHostSessions(hostId, admin)
  const same = open.find(s => (target.lessonId && s.lessonId === target.lessonId) || (target.setId && !s.lessonId && s.setId === target.setId))
  const others = open.filter(s => s.id !== same?.id)
  // Only empty ones: a lesson with students in it is never ended by a click
  // elsewhere (the «Lesson in progress» bar offers End for those).
  const { data: joined } = others.length
    ? await admin.from('session_participants').select('session_id').in('session_id', others.map(s => s.id)).eq('is_host', false)
    : { data: [] }
  const busy = new Set((joined ?? []).map(j => j.session_id as string))
  const empty = closeOthers ? others.filter(s => !busy.has(s.id)) : []
  if (empty.length) {
    const ids = empty.map(s => s.id)
    await admin.from('session_history').update({ ended_at: new Date().toISOString(), end_reason: 'completed' }).in('session_id', ids).is('ended_at', null)
    // CASCADE removes participants, events, progress and state; the delete
    // triggers keep results (106) and attendance (145) as with End.
    await admin.from('sessions').delete().in('id', ids).eq('host_id', hostId).is('student_id', null)
  }
  return same?.id ?? null
}
