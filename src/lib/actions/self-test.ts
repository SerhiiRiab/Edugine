'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { gradeItemAnswer, RECORDED_MECHANICS, type ItemAnswer } from '@/lib/self-test/grading'
import { matchToken } from '@/lib/self-test/match-token'
import { adaptiveStep, loadAdaptiveLesson, type AdaptiveStep } from '@/lib/self-test/adaptive'
import { recomputeMap } from '@/lib/map/server'
import { allResponses, answeredCodes, loadTopicCheckLesson } from '@/lib/map/topic-check-server'
import { topicCheckQueue } from '@/lib/map/topic-check'
import { after } from 'next/server'
import { trackEvent } from '@/lib/analytics/track'

// Self-paced tests (087_self_test_responses.sql): a registered student runs
// a lesson marked self_serve alone. The session row has student_id = the
// student and host_id = the lesson owner. All writes go through these
// actions with the service role, after checking that the session belongs to
// the signed-in student — never on anything else the browser sends.

type Admin = ReturnType<typeof createAdminClient>

export type StartSelfTestResult =
  | { status: 'ok'; code: string }
  | { status: 'finished' }
  | { status: 'not_found' }
  | { status: 'not_student' }
  | { status: 'error'; message: string }

/** Find this student's open session for the test, or create one. */
export async function startOrResumeSelfTest(slug: string): Promise<StartSelfTestResult> {
  const profile = await getCurrentProfile()
  if (!profile || profile.role !== 'student' || !profile.fullName) return { status: 'not_student' }
  const studentId = profile.user.id

  const admin = createAdminClient()
  const { data: lesson } = await admin
    .from('lessons')
    .select('id, owner_id')
    .eq('slug', slug)
    .eq('self_serve', true)
    .maybeSingle()
  if (!lesson) return { status: 'not_found' }

  const open = await findOpenSession(admin, studentId, lesson.id)
  if (open) return { status: 'ok', code: open.code }

  // Pilot: one attempt per student. A finished one goes to the cabinet.
  const { data: finished } = await admin
    .from('sessions')
    .select('id')
    .eq('student_id', studentId)
    .eq('lesson_id', lesson.id)
    .eq('status', 'finished')
    .limit(1)
  if (finished && finished.length > 0) return { status: 'finished' }

  const { data: firstActivity } = await admin
    .from('lesson_activities')
    .select('mechanic_id')
    .eq('lesson_id', lesson.id)
    .order('position', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (!firstActivity) return { status: 'error', message: 'Lesson has no activities' }

  const now = new Date().toISOString()
  const { data: session, error } = await admin
    .from('sessions')
    .insert({
      host_id: lesson.owner_id,
      student_id: studentId,
      lesson_id: lesson.id,
      mechanic_id: firstActivity.mechanic_id,
      current_activity_index: 0,
      status: 'active',
      started_at: now,
      config: { selfPaced: true },
    })
    .select('id, code')
    .single()

  if (error || !session) {
    // Two tabs at once: the unique index (one open session per student and
    // lesson) rejects the second insert — use the one that won.
    if (error?.code === '23505') {
      const again = await findOpenSession(admin, studentId, lesson.id)
      if (again) return { status: 'ok', code: again.code }
    }
    console.error('[startOrResumeSelfTest] insert failed:', error?.message)
    return { status: 'error', message: 'Could not start the test' }
  }

  const { data: participant, error: pErr } = await admin
    .from('session_participants')
    .insert({ session_id: session.id, nickname: profile.fullName.slice(0, 60), is_host: false })
    .select('id')
    .single()
  if (pErr || !participant) {
    console.error('[startOrResumeSelfTest] participant insert failed:', pErr?.message)
    await admin.from('sessions').delete().eq('id', session.id)
    return { status: 'error', message: 'Could not start the test' }
  }

  await admin
    .from('sessions')
    .update({ config: { selfPaced: true, participantId: participant.id } })
    .eq('id', session.id)

  const started = { session_id: session.id as string, lesson_id: lesson.id as string }
  after(() => trackEvent(studentId, 'test_started', started))
  return { status: 'ok', code: session.code }
}

async function findOpenSession(admin: Admin, studentId: string, lessonId: string) {
  const { data } = await admin
    .from('sessions')
    .select('id, code')
    .eq('student_id', studentId)
    .eq('lesson_id', lessonId)
    .neq('status', 'finished')
    .maybeSingle()
  return data
}

/** The signed-in student's own active self-paced session, or null. */
async function ownActiveSession(sessionId: string) {
  const profile = await getCurrentProfile()
  if (!profile || profile.role !== 'student') return null
  const admin = createAdminClient()
  const { data } = await admin
    .from('sessions')
    .select('id, student_id, lesson_id, status, current_activity_index')
    .eq('id', sessionId)
    .maybeSingle()
  if (!data || data.student_id !== profile.user.id || data.status !== 'active' || !data.lesson_id) return null
  return { admin, session: data as { id: string; student_id: string; lesson_id: string; status: string; current_activity_index: number } }
}

function validAnswer(a: ItemAnswer): boolean {
  if (!a || typeof a !== 'object') return false
  switch (a.mechanic) {
    case 'fill_the_gap':
      return Array.isArray(a.blanks) && a.blanks.length <= 20
        && a.blanks.every(b => b === null || (typeof b === 'string' && b.length <= 200))
    case 'word_choice':
      return Array.isArray(a.selections) && a.selections.length <= 20
        && a.selections.every(s => s === null || (Number.isInteger(s) && s >= 0 && s < 50))
    case 'correct_the_mistake':
    case 'sentence_builder':
    case 'listen_type':
    case 'translate_it':
    case 'label_it':
      return typeof a.text === 'string' && a.text.length <= 1000
    case 'find_the_mistake':
      return a.word === null || (Number.isInteger(a.word) && a.word >= 0 && a.word < 200)
    case 'speed_match':
    case 'listen_match':
      return a.choice === null || (typeof a.choice === 'string' && a.choice.length <= 64)
    case 'true_false':
      return a.value === null || typeof a.value === 'boolean'
    case 'odd_one_out':
      return a.choice === null || (Number.isInteger(a.choice) && a.choice >= 0 && a.choice < 50)
    case 'word_formation':
    case 'rephrase':
      return typeof a.text === 'string' && a.text.length <= 1000
    case 'complete_chat':
      return (a.choice === null || (Number.isInteger(a.choice) && a.choice >= 0 && a.choice < 50))
        && (a.text === undefined || (typeof a.text === 'string' && a.text.length <= 1000))
    case 'dialogue_path':
      return a.choice === null || (Number.isInteger(a.choice) && a.choice >= 0 && a.choice < 4)
    case 'listen_quiz':
    case 'listen_choose':
      return a.choice === null || (Number.isInteger(a.choice) && a.choice >= 0 && a.choice < 6)
    default:
      return false
  }
}

/**
 * Store one answer the moment it's given. Correctness is computed here from
 * the stored item, not taken from the browser. Re-answering the same item in
 * the same session overwrites the row.
 */
export async function recordItemResponse(
  sessionId: string,
  itemId: string,
  answer: ItemAnswer,
): Promise<{ ok: boolean }> {
  if (!validAnswer(answer)) return { ok: false }
  const own = await ownActiveSession(sessionId)
  if (!own) return { ok: false }
  const { admin, session } = own

  const { data: item } = await admin
    .from('content_items')
    .select('id, set_id, data, item_code, cluster_code')
    .eq('id', itemId)
    .maybeSingle()
  if (!item) return { ok: false }

  // The item must belong to an activity of this session's lesson.
  const { data: activity } = await admin
    .from('lesson_activities')
    .select('position, mechanic_id')
    .eq('lesson_id', session.lesson_id)
    .eq('content_set_id', item.set_id)
    .order('position', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (!activity || activity.mechanic_id !== answer.mechanic || !RECORDED_MECHANICS.has(activity.mechanic_id)) {
    return { ok: false }
  }

  const { error } = await admin.from('item_responses').upsert(
    {
      session_id: session.id,
      student_id: session.student_id,
      item_id: item.id,
      item_code: item.item_code ?? null,
      cluster_code: item.cluster_code ?? null,
      mechanic_id: activity.mechanic_id,
      activity_index: activity.position,
      answer_raw: answer,
      auto_correct: gradeItemAnswer(answer, (item.data ?? {}) as Record<string, unknown>, {
        expectedMatchToken: matchToken(session.id, item.id),
      }),
      answered_at: new Date().toISOString(),
    },
    { onConflict: 'session_id,item_id' },
  )
  if (error) {
    console.error('[recordItemResponse] upsert failed:', error.message)
    return { ok: false }
  }
  return { ok: true }
}

/** Move to the next activity (only forward, one step at a time). */
export async function advanceSelfTest(sessionId: string, nextIndex: number): Promise<{ ok: boolean }> {
  const own = await ownActiveSession(sessionId)
  if (!own) return { ok: false }
  const { admin, session } = own
  if (nextIndex !== session.current_activity_index + 1) {
    // Already there (double click / retry) is fine; anything else isn't.
    return { ok: nextIndex === session.current_activity_index }
  }
  const { count } = await admin
    .from('lesson_activities')
    .select('id', { count: 'exact', head: true })
    .eq('lesson_id', session.lesson_id)
  if (count === null || nextIndex >= count) return { ok: false }

  const { error } = await admin
    .from('sessions')
    .update({ current_activity_index: nextIndex })
    .eq('id', session.id)
  return { ok: !error }
}

/** Homework only (owner, 2026-12-28): open any activity, in any order. */
export async function openHomeworkActivity(sessionId: string, index: number): Promise<{ ok: boolean }> {
  if (!Number.isInteger(index) || index < 0) return { ok: false }
  const own = await ownActiveSession(sessionId)
  if (!own) return { ok: false }
  const { admin, session } = own
  const { data: hw } = await admin.from('sessions').select('homework_id').eq('id', session.id).maybeSingle()
  if (!hw?.homework_id) return { ok: false }
  const { count } = await admin.from('lesson_activities').select('id', { count: 'exact', head: true }).eq('lesson_id', session.lesson_id)
  if (count === null || index >= count) return { ok: false }
  if (index === session.current_activity_index) return { ok: true }
  const { error } = await admin.from('sessions').update({ current_activity_index: index }).eq('id', session.id)
  return { ok: !error }
}

/**
 * The student pressed Finish. The session is kept (status 'finished') with
 * all its responses — cleanup jobs skip sessions that have a student_id.
 */
export async function finishSelfTest(sessionId: string): Promise<{ ok: boolean }> {
  const own = await ownActiveSession(sessionId)
  if (!own) return { ok: false }
  const { admin, session } = own
  const { error } = await admin
    .from('sessions')
    .update({ status: 'finished', finished_at: new Date().toISOString() })
    .eq('id', session.id)
  if (error) return { ok: false }
  const focus = await focusOf(admin, session.id)
  if (focus) {
    // «Перевірити» (125): only this topic, from all the student's answers.
    await recomputeTopic(admin, session.student_id, session.id, focus)
    return { ok: true }
  }
  // The competency map (089). A failure is logged; the answers are kept and
  // the map can be recomputed later.
  await recomputeMap(admin, session.student_id, session.id)
  after(() => trackEvent(session.student_id, 'test_finished', { session_id: session.id, lesson_id: session.lesson_id }))
  return { ok: true }
}

/** Adaptive test: the next item for this student, chosen from their answers. */
export async function nextAdaptiveStep(sessionId: string): Promise<AdaptiveStep | { kind: 'error' }> {
  const own = await ownActiveSession(sessionId)
  if (!own) return { kind: 'error' }
  const lesson = await loadAdaptiveLesson(own.admin, own.session.lesson_id)
  if (!lesson) return { kind: 'error' }
  return adaptiveStep(own.admin, own.session.id, lesson)
}

/** The topic of a «Перевірити» session (125), else null (also before 125). */
async function focusOf(admin: Admin, sessionId: string): Promise<string | null> {
  const { data, error } = await admin.from('sessions').select('focus_cluster').eq('id', sessionId).maybeSingle()
  return error ? null : ((data?.focus_cluster as string | null | undefined) ?? null)
}

function recomputeTopic(admin: Admin, studentId: string, sessionId: string, cluster: string) {
  return recomputeMap(admin, studentId, sessionId, { cluster, allAnswers: map => allResponses(admin, studentId, map) })
}

export type StartTopicCheckResult =
  | { status: 'ok'; code: string }
  | { status: 'nothing_left' }
  | { status: 'not_student' }
  | { status: 'error' }

/**
 * «Перевірити» on the star map (125): a session on the Topic Check lesson
 * for one topic. Resumes an open one on the same topic; an open one on
 * another topic is finished first (its answers count for its topic).
 */
export async function startTopicCheck(clusterCode: string): Promise<StartTopicCheckResult> {
  const profile = await getCurrentProfile()
  if (!profile || profile.role !== 'student') return { status: 'not_student' }
  if (typeof clusterCode !== 'string' || !/^[A-Z]\d{1,2}$/.test(clusterCode)) return { status: 'error' }
  const studentId = profile.user.id
  const admin = createAdminClient()
  const lesson = await loadTopicCheckLesson(admin)
  if (!lesson) return { status: 'error' }

  const { data: open } = await admin
    .from('sessions')
    .select('id, code, focus_cluster')
    .eq('student_id', studentId)
    .eq('lesson_id', lesson.id)
    .neq('status', 'finished')
    .maybeSingle()
  if (open?.focus_cluster === clusterCode) return { status: 'ok', code: open.code as string }

  const answered = await answeredCodes(admin, studentId, open?.id as string | undefined)
  if (topicCheckQueue(lesson.map.items, clusterCode, answered).length === 0) return { status: 'nothing_left' }

  if (open) {
    await admin.from('sessions').update({ status: 'finished', finished_at: new Date().toISOString() }).eq('id', open.id)
    if (open.focus_cluster) await recomputeTopic(admin, studentId, open.id as string, open.focus_cluster as string)
  }

  const now = new Date().toISOString()
  const { data: session, error } = await admin
    .from('sessions')
    .insert({
      host_id: lesson.ownerId,
      student_id: studentId,
      lesson_id: lesson.id,
      mechanic_id: lesson.firstMechanic,
      current_activity_index: 0,
      status: 'active',
      started_at: now,
      focus_cluster: clusterCode,
      config: { selfPaced: true },
    })
    .select('id, code')
    .single()
  if (error || !session) {
    console.error('[startTopicCheck] insert failed:', error?.message)
    return { status: 'error' }
  }
  const { data: participant, error: pErr } = await admin
    .from('session_participants')
    .insert({ session_id: session.id, nickname: (profile.fullName ?? 'Student').slice(0, 60), is_host: false })
    .select('id')
    .single()
  if (pErr || !participant) {
    console.error('[startTopicCheck] participant insert failed:', pErr?.message)
    await admin.from('sessions').delete().eq('id', session.id)
    return { status: 'error' }
  }
  await admin.from('sessions').update({ config: { selfPaced: true, participantId: participant.id } }).eq('id', session.id)
  return { status: 'ok', code: session.code as string }
}
