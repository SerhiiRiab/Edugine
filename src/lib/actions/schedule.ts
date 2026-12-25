'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups, canUseTutorCabinet } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSchoolStaffId } from '@/lib/tutor/access'
import { trackEvent } from '@/lib/analytics/track'
import { loadSlot, mayStartLesson } from '@/lib/schedule/server'
import { kyivDate, slotProblem, upcoming, weekdayOf } from '@/lib/schedule/core'

// Weekly timetable (146). Coordinators / admins set slots; the slot's tutor
// (or a coordinator / admin) starts a lesson from it. Service-role writes
// after these checks.

type Result = { ok: true } | { ok: false; error: string }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface NewSlotInput {
  target: 'group' | 'student'
  targetId: string
  tutorId: string
  /** Weekly: ISO weekdays (1 = Monday). Ignored for a one-off lesson. */
  weekdays: number[]
  startTime: string
  endTime: string
  /** Weekly: from this date (optional). */
  startsOn?: string | null
  /** One-off lesson on this date. */
  once?: string | null
}

export async function createScheduleSlots(input: NewSlotInput): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) return { ok: false, error: 'Not allowed.' }
  if ((input.target !== 'group' && input.target !== 'student') || !UUID_RE.test(input.targetId)) return { ok: false, error: 'Pick a group or a student.' }
  if (!UUID_RE.test(input.tutorId) || !(await isSchoolStaffId(input.tutorId))) return { ok: false, error: 'Pick the teacher.' }
  const problem = slotProblem(input)
  if (problem) return { ok: false, error: problem }
  const once = input.once || null
  const days = once ? [weekdayOf(once)] : [...new Set(input.weekdays)]
  const rows = days.map(weekday => ({
    group_id: input.target === 'group' ? input.targetId : null,
    student_id: input.target === 'student' ? input.targetId : null,
    tutor_id: input.tutorId,
    weekday,
    start_time: input.startTime,
    end_time: input.endTime,
    starts_on: once ?? (input.startsOn || null),
    ends_on: once,
    created_by: me.user.id,
  }))
  const { error } = await createAdminClient().from('schedule_slots').insert(rows)
  if (error) return { ok: false, error: /schedule_slots|relation/i.test(error.message) ? 'Run migration 146 first.' : 'Could not save.' }
  revalidatePath('/school/schedule')
  return { ok: true }
}

export async function deleteScheduleSlot(id: string): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role) || !UUID_RE.test(id)) return { ok: false, error: 'Not allowed.' }
  const { error } = await createAdminClient().from('schedule_slots').delete().eq('id', id)
  if (error) return { ok: false, error: 'Could not delete.' }
  revalidatePath('/school/schedule')
  return { ok: true }
}

/**
 * «Start» on a timetable lesson: a live session of the chosen lesson with
 * the group / student invited at once (their call link comes with it).
 */
export async function startScheduledLesson(slotId: string, date: string, lessonId: string): Promise<{ ok: false; error: string }> {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role) || !UUID_RE.test(slotId) || !UUID_RE.test(lessonId)) return { ok: false, error: 'Not allowed.' }
  const slot = await loadSlot(slotId)
  if (!slot) return { ok: false, error: 'This lesson is no longer in the timetable.' }
  if (slot.tutorId !== me.user.id && !canManageStudentGroups(me.role)) return { ok: false, error: 'Not your lesson.' }
  if (!upcoming([slot], new Date(), 14).some(o => o.date === date) && date !== kyivDate(new Date())) return { ok: false, error: 'This date is not in the timetable.' }
  if (!(await mayStartLesson(me, lessonId))) return { ok: false, error: 'You can’t start this lesson.' }

  const admin = createAdminClient()
  const { data: first } = await admin.from('lesson_activities').select('mechanic_id').eq('lesson_id', lessonId).order('position').limit(1).maybeSingle()
  if (!first) return { ok: false, error: 'This lesson has no activities yet.' }
  const { data: session, error } = await admin.from('sessions').insert({
    host_id: me.user.id,
    mechanic_id: first.mechanic_id,
    lesson_id: lessonId,
    current_activity_index: 0,
    status: 'waiting',
  }).select('id').single()
  if (error || !session) return { ok: false, error: 'Could not start the lesson. Try again.' }
  if (slot.memberIds.length) {
    await admin.from('session_invites').upsert(
      slot.memberIds.map(id => ({ session_id: session.id, student_id: id, invited_by: me.user.id })),
      { onConflict: 'session_id,student_id', ignoreDuplicates: true },
    )
  }
  after(() => trackEvent(me.user.id, 'session_started', { session_id: session.id, kind: 'lesson', lesson_id: lessonId, mechanic_id: first.mechanic_id, source: 'schedule' }))
  redirect(`/tutor/sessions/${session.id}/host`)
}
