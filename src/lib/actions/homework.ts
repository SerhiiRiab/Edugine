'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups, canUseTutorCabinet } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { canTeachStudent } from '@/lib/tutor/access'
import { isSchoolStaffMember } from '@/lib/student-groups/server'
import { homeworkReaches, loadHomework, mayAssignLesson } from '@/lib/homework/server'
import { cleanNote, dueFromInput, itemCountsForScore } from '@/lib/homework/core'

// Homework (137). Staff assign (the student's tutors / coordinators /
// admins; a group: its tutor or coordinators / admins); the student runs it
// in the self-paced player. Service-role writes after these checks.

type Result = { ok: true } | { ok: false; error: string }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface AssignInput {
  lessonId: string
  target: 'student' | 'group'
  targetId: string
  due?: string
  note?: string
}

async function mayAssignTo(me: NonNullable<Awaited<ReturnType<typeof getCurrentProfile>>>, target: 'student' | 'group', id: string) {
  if (target === 'student') return canTeachStudent(me, id)
  if (canManageStudentGroups(me.role)) return true
  if (!(await isSchoolStaffMember(me.user.id))) return false
  const { data } = await createAdminClient().from('student_groups').select('tutor_id').eq('id', id).maybeSingle()
  return data?.tutor_id === me.user.id
}

export async function assignHomework(input: AssignInput): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role)) return { ok: false, error: 'Not allowed.' }
  if (!UUID_RE.test(input.lessonId) || !UUID_RE.test(input.targetId) || (input.target !== 'student' && input.target !== 'group')) {
    return { ok: false, error: 'Pick a lesson and who it is for.' }
  }
  const due = dueFromInput(input.due)
  if (due === 'invalid') return { ok: false, error: 'Pick a due date within a year.' }
  if (!(await mayAssignTo(me, input.target, input.targetId))) return { ok: false, error: 'Not your student or group.' }
  if (!(await mayAssignLesson(me, input.lessonId))) return { ok: false, error: 'You can’t assign this lesson.' }

  const admin = createAdminClient()
  const { data: acts } = await admin.from('lesson_activities').select('mechanic_id, content_sets(content_items(data))').eq('lesson_id', input.lessonId)
  type Act = { mechanic_id: string; content_sets: { content_items: { data: Record<string, unknown> }[] } | null }
  if (!((acts ?? []) as unknown as Act[]).some(a => (a.content_sets?.content_items ?? []).some(i => itemCountsForScore(a.mechanic_id, i.data)))) {
    return { ok: false, error: 'This lesson has no exercises a student can do alone (Fill the Gap, Word Choice, Correct the Mistake, Sentence Builder, Find the Mistake, True/False, Speed Match, Listen & Type with recordings).' }
  }
  const { error } = await admin.from('homework').insert({
    lesson_id: input.lessonId,
    created_by: me.user.id,
    student_id: input.target === 'student' ? input.targetId : null,
    group_id: input.target === 'group' ? input.targetId : null,
    due_at: due,
    note: cleanNote(input.note),
  })
  if (error) return { ok: false, error: /homework|relation/i.test(error.message) ? 'Run migration 137 first.' : 'Could not save.' }
  revalidatePath('/tutor/homework')
  if (input.target === 'student') {
    revalidatePath(`/tutor/students/${input.targetId}`)
    revalidatePath(`/school/students/${input.targetId}`)
  }
  return { ok: true }
}

/** Take it back (the person who set it, or a coordinator / admin). Done work stays in results. */
export async function cancelHomework(id: string): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role) || !UUID_RE.test(id)) return { ok: false, error: 'Not allowed.' }
  const hw = await loadHomework(id)
  if (!hw) return { ok: false, error: 'Not found.' }
  if (hw.createdBy !== me.user.id && !canManageStudentGroups(me.role)) return { ok: false, error: 'Not allowed.' }
  const { error } = await createAdminClient().from('homework').update({ cancelled_at: new Date().toISOString() }).eq('id', id)
  if (error) return { ok: false, error: 'Could not save.' }
  revalidatePath('/tutor/homework')
  return { ok: true }
}

export type StartHomeworkResult = { status: 'ok'; code: string } | { status: 'done' } | { status: 'error'; message: string }

/** The student opens their homework: resume their session or start one. */
export async function startHomework(id: string): Promise<StartHomeworkResult> {
  const me = await getCurrentProfile()
  if (!me || me.role !== 'student' || !UUID_RE.test(id)) return { status: 'error', message: 'Увійдіть як учень.' }
  const hw = await loadHomework(id)
  if (!hw || hw.cancelled || !(await homeworkReaches(hw, me.user.id))) return { status: 'error', message: 'Це домашнє вам не задано.' }
  const admin = createAdminClient()

  const existing = await admin.from('sessions').select('code, status').eq('homework_id', id).eq('student_id', me.user.id).maybeSingle()
  if (existing.data) return existing.data.status === 'finished' ? { status: 'done' } : { status: 'ok', code: existing.data.code as string }

  const { data: first } = await admin.from('lesson_activities').select('mechanic_id').eq('lesson_id', hw.lessonId).order('position').limit(1).maybeSingle()
  if (!first) return { status: 'error', message: 'У цьому уроці немає вправ.' }
  const name = (me.fullName || me.user.email || 'Учень').slice(0, 60)
  const { data: session, error } = await admin.from('sessions').insert({
    host_id: hw.createdBy ?? me.user.id,
    student_id: me.user.id,
    lesson_id: hw.lessonId,
    homework_id: id,
    mechanic_id: first.mechanic_id,
    current_activity_index: 0,
    status: 'active',
    started_at: new Date().toISOString(),
    config: { selfPaced: true, homework: true },
  }).select('id, code').single()
  if (error || !session) {
    if (error?.code === '23505') {
      const again = await admin.from('sessions').select('code, status').eq('homework_id', id).eq('student_id', me.user.id).maybeSingle()
      if (again.data) return again.data.status === 'finished' ? { status: 'done' } : { status: 'ok', code: again.data.code as string }
      return { status: 'error', message: 'Спершу завершіть інше розпочате завдання з цим уроком.' }
    }
    console.error('[startHomework] insert failed:', error?.message)
    return { status: 'error', message: 'Не вдалося почати. Спробуйте ще раз.' }
  }
  const { data: participant } = await admin.from('session_participants').insert({ session_id: session.id, nickname: name, is_host: false }).select('id').single()
  if (!participant) {
    await admin.from('sessions').delete().eq('id', session.id)
    return { status: 'error', message: 'Не вдалося почати. Спробуйте ще раз.' }
  }
  await admin.from('sessions').update({ config: { selfPaced: true, homework: true, participantId: participant.id } }).eq('id', session.id)
  return { status: 'ok', code: session.code as string }
}

/**
 * The student pressed «Завершити домашнє»: close the session and write one
 * result per scored activity into live_lesson_results (homework_id set), so
 * «Мої уроки» and the map (stage 8) count it.
 */
export async function finishHomework(sessionId: string): Promise<{ ok: boolean }> {
  const me = await getCurrentProfile()
  if (!me || me.role !== 'student' || !UUID_RE.test(sessionId)) return { ok: false }
  const admin = createAdminClient()
  const { data: s } = await admin.from('sessions').select('id, student_id, host_id, lesson_id, homework_id, status, started_at, config').eq('id', sessionId).maybeSingle()
  if (!s || s.student_id !== me.user.id || !s.homework_id || !s.lesson_id) return { ok: false }
  if (s.status !== 'finished') {
    const { error } = await admin.from('sessions').update({ status: 'finished', finished_at: new Date().toISOString() }).eq('id', s.id)
    if (error) return { ok: false }
  }

  const participantId = (s.config as { participantId?: string } | null)?.participantId
  if (participantId) {
    const [{ data: acts }, { data: resp }] = await Promise.all([
      admin.from('lesson_activities').select('mechanic_id, position, content_set_id, content_sets(title, content_items(id, data))').eq('lesson_id', s.lesson_id),
      admin.from('item_responses').select('item_id, auto_correct, answered_at').eq('session_id', s.id),
    ])
    const byItem = new Map((resp ?? []).map(r => [r.item_id as string, r]))
    type A = { mechanic_id: string; position: number; content_set_id: string | null; content_sets: { title: string | null; content_items: { id: string; data: Record<string, unknown> }[] } | null }
    const playable = (a: A) => (a.content_sets?.content_items ?? []).filter(i => itemCountsForScore(a.mechanic_id, i.data))
    const rows = ((acts ?? []) as unknown as A[]).filter(a => playable(a).length > 0).map(a => {
      const items = playable(a)
      const answered = items.map(i => byItem.get(i.id)).filter(Boolean)
      const correct = answered.filter(r => r!.auto_correct === true).length
      const last = answered.map(r => r!.answered_at as string).sort().pop() ?? null
      return {
        session_id: s.id, host_id: s.host_id, lesson_id: s.lesson_id, set_id: a.content_set_id,
        mechanic_id: a.mechanic_id, activity_index: a.position, activity_title: a.content_sets?.title ?? '',
        participant_id: participantId, participant_name: (me.fullName || 'Учень').slice(0, 60), student_id: me.user.id,
        score: correct, correct, incorrect: items.length - correct, total: items.length,
        answered_at: last, session_started_at: s.started_at, homework_id: s.homework_id,
      }
    })
    if (rows.length) {
      const first = await admin.from('live_lesson_results').upsert(rows, { onConflict: 'session_id,participant_id,activity_index' })
      if (first.error) console.error('[finishHomework] results not saved:', first.error.message)
    }
  }
  revalidatePath('/student')
  revalidatePath(`/student/homework/${s.homework_id}`)
  return { ok: true }
}
