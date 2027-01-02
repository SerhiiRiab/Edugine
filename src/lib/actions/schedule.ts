'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups, canUseTutorCabinet } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSchoolStaffId } from '@/lib/tutor/access'
import { trackEvent } from '@/lib/analytics/track'
import { loadOccurrences, loadSlot, mayStartLesson } from '@/lib/schedule/server'
import { canStartNow, kyivDate, pastOccurrences, slotProblem, upcoming, weekdayOf } from '@/lib/schedule/core'
import { TRIAL_MINUTES } from '@/lib/schedule/trials'
import { isSchoolProgram } from '@/lib/trial/result-server'
import { reuseOrCloseOpen } from '@/lib/live/open-sessions'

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
  if (!me || !canManageStudentGroups(me.role)) return { ok: false, error: 'Немає доступу.' }
  if ((input.target !== 'group' && input.target !== 'student') || !UUID_RE.test(input.targetId)) return { ok: false, error: 'Оберіть групу або студента.' }
  if (!UUID_RE.test(input.tutorId) || !(await isSchoolStaffId(input.tutorId))) return { ok: false, error: 'Оберіть викладача.' }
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
  if (error) return { ok: false, error: /schedule_slots|relation/i.test(error.message) ? 'Спершу запустіть міграцію 146.' : 'Не вдалося зберегти.' }
  revalidatePath('/school/schedule')
  return { ok: true }
}

export async function deleteScheduleSlot(id: string): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role) || !UUID_RE.test(id)) return { ok: false, error: 'Немає доступу.' }
  const { error } = await createAdminClient().from('schedule_slots').delete().eq('id', id)
  if (error) return { ok: false, error: 'Не вдалося видалити.' }
  revalidatePath('/school/schedule')
  return { ok: true }
}

/**
 * «Start» on a timetable lesson: a live session of the chosen lesson with
 * the group / student invited at once (their call link comes with it).
 */
export async function startScheduledLesson(slotId: string, date: string, lessonId: string): Promise<{ ok: false; error: string }> {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role) || !UUID_RE.test(slotId) || !UUID_RE.test(lessonId)) return { ok: false, error: 'Немає доступу.' }
  const slot = await loadSlot(slotId)
  if (!slot) return { ok: false, error: 'This lesson is no longer in the timetable.' }
  if (slot.tutorId !== me.user.id && !canManageStudentGroups(me.role)) return { ok: false, error: 'Not your lesson.' }
  const occ = (await loadOccurrences([slot], new Date(), 14)).find(o => o.date === date)
  if (!occ || occ.cancelled) return { ok: false, error: 'This date is not in the timetable.' }
  if (!(await mayStartLesson(me, lessonId))) return { ok: false, error: 'You can’t start this lesson.' }

  const admin = createAdminClient()
  const { data: first } = await admin.from('lesson_activities').select('mechanic_id').eq('lesson_id', lessonId).order('position').limit(1).maybeSingle()
  if (!first) return { ok: false, error: 'This lesson has no activities yet.' }
  // Already open (the teacher left the host page): back to it, the invites topped up.
  const reuse = await reuseOrCloseOpen(me.user.id, { lessonId }, admin)
  const created = reuse ? null : await admin.from('sessions').insert({
    host_id: me.user.id,
    mechanic_id: first.mechanic_id,
    lesson_id: lessonId,
    current_activity_index: 0,
    status: 'waiting',
  }).select('id').single()
  const session = reuse ? { id: reuse } : created?.data
  if (!session) return { ok: false, error: 'Could not start the lesson. Try again.' }
  if (slot.memberIds.length) {
    await admin.from('session_invites').upsert(
      slot.memberIds.map(id => ({ session_id: session.id, student_id: id, invited_by: me.user.id })),
      { onConflict: 'session_id,student_id', ignoreDuplicates: true },
    )
  }
  if (!reuse) after(() => trackEvent(me.user.id, 'session_started', { session_id: session.id, kind: 'lesson', lesson_id: lessonId, mechanic_id: first.mechanic_id, source: 'schedule' }))
  redirect(`/tutor/sessions/${session.id}/host`)
}

// ── Stage 2 (147): programs, skips, a lesson planned for a date ─────────

/** Coordinator / admin: the program of a group or a student (null = none). */
export async function assignScheduleProgram(target: 'group' | 'student', targetId: string, programId: string | null): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) return { ok: false, error: 'Немає доступу.' }
  if ((target !== 'group' && target !== 'student') || !UUID_RE.test(targetId)) return { ok: false, error: 'Оберіть групу або студента.' }
  const admin = createAdminClient()
  const col = target === 'group' ? 'group_id' : 'student_id'
  if (!programId) {
    const { error } = await admin.from('schedule_programs').delete().eq(col, targetId)
    if (error) return { ok: false, error: 'Не вдалося зберегти.' }
  } else {
    if (!UUID_RE.test(programId) || !(await isSchoolProgram(programId))) return { ok: false, error: 'Оберіть програму школи.' }
    await admin.from('schedule_programs').delete().eq(col, targetId)
    const { error } = await admin.from('schedule_programs').insert({ [col]: targetId, program_id: programId, assigned_by: me.user.id })
    if (error) return { ok: false, error: /schedule_programs|relation/i.test(error.message) ? 'Спершу запустіть міграцію 147.' : 'Не вдалося зберегти.' }
  }
  revalidatePath('/school/schedule')
  revalidatePath('/tutor/schedule')
  return { ok: true }
}

/** The slot's teacher (or a coordinator / admin) skips the program's lesson for this group / student, or undoes it. */
export async function skipProgramLesson(slotId: string, lessonId: string, undo = false): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role) || !UUID_RE.test(slotId) || !UUID_RE.test(lessonId)) return { ok: false, error: 'Немає доступу.' }
  const slot = await loadSlot(slotId)
  if (!slot) return { ok: false, error: 'This lesson is no longer in the timetable.' }
  if (slot.tutorId !== me.user.id && !canManageStudentGroups(me.role)) return { ok: false, error: 'Not your lesson.' }
  const admin = createAdminClient()
  const col = slot.groupId ? 'group_id' : 'student_id'
  const targetId = (slot.groupId ?? slot.studentId)!
  const { data: prog } = await admin.from('schedule_programs').select('program_id').eq(col, targetId).maybeSingle()
  if (!prog) return { ok: false, error: 'No program here.' }
  const { data: inProgram } = await admin.from('program_lessons').select('lesson_id').eq('program_id', prog.program_id).eq('lesson_id', lessonId).maybeSingle()
  if (!inProgram) return { ok: false, error: 'This lesson is not in the program.' }
  const { error } = undo
    ? await admin.from('program_skips').delete().eq(col, targetId).eq('program_id', prog.program_id).eq('lesson_id', lessonId)
    : await admin.from('program_skips').insert({ [col]: targetId, program_id: prog.program_id, lesson_id: lessonId, skipped_by: me.user.id })
  if (error && !/duplicate|unique/i.test(error.message)) return { ok: false, error: 'Не вдалося зберегти.' }
  revalidatePath('/tutor/schedule')
  revalidatePath('/school/schedule')
  return { ok: true }
}

/** Coordinator / admin: the lesson for one date of a slot (null = none). */
export async function setPlannedLesson(slotId: string, date: string, lessonId: string | null): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role) || !UUID_RE.test(slotId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'Немає доступу.' }
  if (lessonId && (!UUID_RE.test(lessonId) || !(await mayStartLesson(me, lessonId)))) return { ok: false, error: 'Оберіть урок школи.' }
  const slot = await loadSlot(slotId)
  if (!slot || !upcoming([slot], new Date(), 60).some(o => o.date === date)) return { ok: false, error: 'This date is not in the timetable.' }
  const { error } = await createAdminClient().from('schedule_lessons').upsert(
    { slot_id: slotId, occurs_on: date, lesson_id: lessonId, assigned_by: me.user.id, updated_at: new Date().toISOString() },
    { onConflict: 'slot_id,occurs_on' },
  )
  if (error) return { ok: false, error: 'Не вдалося зберегти.' }
  revalidatePath('/school/schedule')
  revalidatePath('/tutor/schedule')
  return { ok: true }
}

/** «Start» on a trial lesson in the timetable: the trial's tutor (or a coordinator / admin), from 30 min before. */
export async function startTrialLesson(trialId: string, lessonId: string): Promise<{ ok: false; error: string }> {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role) || !UUID_RE.test(trialId) || !UUID_RE.test(lessonId)) return { ok: false, error: 'Немає доступу.' }
  const admin = createAdminClient()
  const { data: trial } = await admin.from('trial_requests').select('student_id, tutor_id, status, scheduled_at').eq('id', trialId).maybeSingle()
  if (!trial || trial.status !== 'scheduled' || !trial.scheduled_at) return { ok: false, error: 'This trial lesson is no longer scheduled.' }
  if (trial.tutor_id !== me.user.id && !canManageStudentGroups(me.role)) return { ok: false, error: 'Not your lesson.' }
  const start = new Date(trial.scheduled_at as string)
  if (!canStartNow({ slotId: '', date: '', start: start.toISOString(), end: new Date(start.getTime() + TRIAL_MINUTES * 60000).toISOString() }, new Date())) return { ok: false, error: 'Start opens 30 minutes before the lesson.' }
  if (!(await mayStartLesson(me, lessonId))) return { ok: false, error: 'You can’t start this lesson.' }
  const { data: first } = await admin.from('lesson_activities').select('mechanic_id').eq('lesson_id', lessonId).order('position').limit(1).maybeSingle()
  if (!first) return { ok: false, error: 'This lesson has no activities yet.' }
  const reuse = await reuseOrCloseOpen(me.user.id, { lessonId }, admin)
  const created = reuse ? null : await admin.from('sessions').insert({
    host_id: me.user.id, mechanic_id: first.mechanic_id, lesson_id: lessonId, current_activity_index: 0, status: 'waiting',
  }).select('id').single()
  const session = reuse ? { id: reuse } : created?.data
  if (!session) return { ok: false, error: 'Could not start the lesson. Try again.' }
  await admin.from('session_invites').upsert({ session_id: session.id, student_id: trial.student_id, invited_by: me.user.id }, { onConflict: 'session_id,student_id', ignoreDuplicates: true })
  if (!reuse) after(() => trackEvent(me.user.id, 'session_started', { session_id: session.id, kind: 'lesson', lesson_id: lessonId, mechanic_id: first.mechanic_id, source: 'trial' }))
  redirect(`/tutor/sessions/${session.id}/host`)
}

// ── «Перенесено» (owner, 2026-12-25): this time the lesson won't happen ──

/** The coordinator or the lesson's teacher marks one date «Перенесено» (or undoes it). The timetable goes on as usual. */
export async function setLessonMoved(slotId: string, date: string, moved: boolean): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role) || !UUID_RE.test(slotId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'Немає доступу.' }
  const slot = await loadSlot(slotId)
  if (!slot) return { ok: false, error: 'This lesson is no longer in the timetable.' }
  if (slot.tutorId !== me.user.id && !canManageStudentGroups(me.role)) return { ok: false, error: 'Not your lesson.' }
  // Coming dates; one of the last 7 days (a lesson that didn't take place) — coordinators / admins only.
  const coming = upcoming([slot], new Date(), 60).some(o => o.date === date)
  const past = canManageStudentGroups(me.role) && pastOccurrences([slot], new Date(), 7).some(o => o.date === date)
  if (!coming && !past) return { ok: false, error: 'This date is not in the timetable.' }
  const { error } = await createAdminClient().from('schedule_lessons').upsert(
    { slot_id: slotId, occurs_on: date, cancelled: moved, assigned_by: me.user.id, updated_at: new Date().toISOString() },
    { onConflict: 'slot_id,occurs_on' },
  )
  if (error) return { ok: false, error: 'Не вдалося зберегти.' }
  revalidatePath('/tutor/schedule')
  revalidatePath('/school/schedule')
  revalidatePath('/student')
  revalidatePath('/student/lessons')
  return { ok: true }
}

// ── 148: pause a group / student (coordinator / admin) ──────────────────

/** Pause a group or a student — until «Resume» (`until` null) or until a date (inclusive) — or resume them. */
export async function setSchedulePaused(target: 'group' | 'student', targetId: string, paused: boolean, until: string | null = null): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canManageStudentGroups(me.role)) return { ok: false, error: 'Немає доступу.' }
  if ((target !== 'group' && target !== 'student') || !UUID_RE.test(targetId)) return { ok: false, error: 'Оберіть групу або студента.' }
  const today = kyivDate(new Date())
  if (paused && until && (!/^\d{4}-\d{2}-\d{2}$/.test(until) || until < today)) return { ok: false, error: 'Кінцева дата — сьогодні або пізніше.' }
  const admin = createAdminClient()
  const col = target === 'group' ? 'group_id' : 'student_id'
  const { error: delError } = await admin.from('schedule_pauses').delete().eq(col, targetId)
  if (delError) return { ok: false, error: /schedule_pauses|relation/i.test(delError.message) ? 'Спершу запустіть міграцію 148.' : 'Не вдалося зберегти.' }
  if (paused) {
    const { error } = await admin.from('schedule_pauses').insert({ [col]: targetId, paused_from: today, paused_until: until || null, paused_by: me.user.id })
    if (error) return { ok: false, error: 'Не вдалося зберегти.' }
  }
  revalidatePath('/school/schedule')
  revalidatePath('/tutor/schedule')
  revalidatePath('/student')
  revalidatePath('/student/lessons')
  return { ok: true }
}
