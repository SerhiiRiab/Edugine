'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageStudentGroups, canUseTutorCabinet } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { canTeachStudent } from '@/lib/tutor/access'
import { homeworkReaches, loadHomework, loadHomeworkReview } from '@/lib/homework/server'
import { mistakeActivities, readRetake, retakeCounts, type RetakeConfig } from '@/lib/homework/attempts'
import { homeworkTargetProblem } from '@/lib/homework/lesson-link'
import { itemCountsForScore } from '@/lib/homework/core'

// Homework (137; per lesson since 144): given automatically after a live
// lesson (syncAutoHomework); staff can only remove it; the student runs it
// in the self-paced player. Service-role writes after these checks.

type Result = { ok: true } | { ok: false; error: string }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Take it back (the person who set it, or a coordinator / admin). Done work stays in results. */
export async function cancelHomework(id: string): Promise<Result> {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role) || !UUID_RE.test(id)) return { ok: false, error: 'Not allowed.' }
  const hw = await loadHomework(id)
  if (!hw) return { ok: false, error: 'Not found.' }
  // The person who set it, coordinators / admins, and (per-lesson homework,
  // 144) any of the student's tutors.
  const mayRemove = hw.createdBy === me.user.id || canManageStudentGroups(me.role) || (!!hw.studentId && await canTeachStudent(me, hw.studentId))
  if (!mayRemove) return { ok: false, error: 'Not allowed.' }
  const { error } = await createAdminClient().from('homework').update({ cancelled_at: new Date().toISOString() }).eq('id', id)
  if (error) return { ok: false, error: 'Could not save.' }
  if (hw.studentId) { revalidatePath(`/tutor/students/${hw.studentId}`); revalidatePath(`/school/students/${hw.studentId}`) }
  return { ok: true }
}

export type StartHomeworkResult = { status: 'ok'; code: string } | { status: 'done' } | { status: 'error'; message: string }

type Admin = ReturnType<typeof createAdminClient>
type Me = NonNullable<Awaited<ReturnType<typeof getCurrentProfile>>>
type Hw = NonNullable<Awaited<ReturnType<typeof loadHomework>>>
type Run = { id: string; code: string; status: string; homework_attempt: number; finished_at: string | null }

/** The student's attempts at this homework, latest first (156). */
async function runsOf(admin: Admin, homeworkId: string, studentId: string): Promise<Run[]> {
  const { data } = await admin.from('sessions').select('id, code, status, homework_attempt, finished_at')
    .eq('homework_id', homeworkId).eq('student_id', studentId).order('homework_attempt', { ascending: false })
  return (data ?? []) as Run[]
}

/** Open a new attempt (its own session and participant). */
async function openAttempt(admin: Admin, hw: Hw, me: Me, attempt: number, retake: RetakeConfig | null, firstIndex: number): Promise<StartHomeworkResult> {
  const { data: first } = await admin.from('lesson_activities').select('mechanic_id').eq('lesson_id', hw.lessonId).order('position').limit(1).maybeSingle()
  if (!first) return { status: 'error', message: 'У цьому уроці немає вправ.' }
  const name = (me.fullName || me.user.email || 'Учень').slice(0, 60)
  const base = { selfPaced: true, homework: true, ...(retake ? { retake } : {}) }
  const { data: session, error } = await admin.from('sessions').insert({
    host_id: hw.createdBy ?? me.user.id,
    student_id: me.user.id,
    lesson_id: hw.lessonId,
    homework_id: hw.id,
    homework_attempt: attempt,
    mechanic_id: first.mechanic_id,
    current_activity_index: firstIndex,
    status: 'active',
    started_at: new Date().toISOString(),
    config: base,
  }).select('id, code').single()
  if (error || !session) {
    if (error?.code === '23505') {
      const open = (await runsOf(admin, hw.id, me.user.id)).find(r => r.status !== 'finished')
      if (open) return { status: 'ok', code: open.code }
      return { status: 'error', message: 'Спершу завершіть інше розпочате завдання з цим уроком.' }
    }
    console.error('[homework] attempt insert failed:', error?.message)
    return { status: 'error', message: 'Не вдалося почати. Спробуйте ще раз.' }
  }
  const { data: participant } = await admin.from('session_participants').insert({ session_id: session.id, nickname: name, is_host: false }).select('id').single()
  if (!participant) {
    await admin.from('sessions').delete().eq('id', session.id)
    return { status: 'error', message: 'Не вдалося почати. Спробуйте ще раз.' }
  }
  await admin.from('sessions').update({ config: { ...base, participantId: participant.id } }).eq('id', session.id)
  return { status: 'ok', code: session.code as string }
}

async function studentAndHomework(id: string) {
  const me = await getCurrentProfile()
  if (!me || me.role !== 'student' || !UUID_RE.test(id)) return { error: 'Увійдіть як учень.' } as const
  const hw = await loadHomework(id)
  if (!hw || hw.cancelled || !(await homeworkReaches(hw, me.user.id))) return { error: 'Це домашнє вам не задано.' } as const
  return { me, hw } as const
}

/** The student opens their homework: resume the open attempt or start the first one. */
export async function startHomework(id: string): Promise<StartHomeworkResult> {
  const got = await studentAndHomework(id)
  if ('error' in got) return { status: 'error', message: got.error! }
  const admin = createAdminClient()
  const last = (await runsOf(admin, id, got.me.user.id))[0]
  if (last) return last.status === 'finished' ? { status: 'done' } : { status: 'ok', code: last.code }
  return openAttempt(admin, got.hw, got.me, 1, null, 0)
}

/**
 * «Пройти ще раз» (156): a new attempt after the last one was finished —
 * the whole homework, or only the activities that had mistakes in it.
 */
export async function retakeHomework(id: string, onlyMistakes: boolean): Promise<StartHomeworkResult> {
  const got = await studentAndHomework(id)
  if ('error' in got) return { status: 'error', message: got.error! }
  const admin = createAdminClient()
  const runs = await runsOf(admin, id, got.me.user.id)
  const last = runs[0]
  if (!last) return startHomework(id)
  if (last.status !== 'finished') return { status: 'ok', code: last.code }
  let activities: number[] | null = null
  let firstIndex = 0
  if (onlyMistakes) {
    const review = await loadHomeworkReview(id, got.me.user.id, last.homework_attempt)
    activities = mistakeActivities(review?.activities ?? [])
    if (!activities.length) return { status: 'error', message: 'Помилок немає: усі вправи зроблено правильно.' }
    firstIndex = Math.min(...activities)
  }
  return openAttempt(admin, got.hw, got.me, last.homework_attempt + 1, { activities, after: last.finished_at }, firstIndex)
}

/**
 * The student pressed «Завершити домашнє»: close the session and write one
 * result per scored activity they answered into live_lesson_results
 * (homework_id set), so «Мої уроки» and the map (stage 8) count it.
 * A retake (156) writes them only when done on another Kyiv day than the
 * one the previous attempt's answers were shown; else it is practice only.
 */
export async function finishHomework(sessionId: string): Promise<{ ok: boolean }> {
  const me = await getCurrentProfile()
  if (!me || me.role !== 'student' || !UUID_RE.test(sessionId)) return { ok: false }
  const admin = createAdminClient()
  const { data: s } = await admin.from('sessions').select('id, student_id, host_id, lesson_id, homework_id, status, started_at, config').eq('id', sessionId).maybeSingle()
  if (!s || s.student_id !== me.user.id || !s.homework_id || !s.lesson_id) return { ok: false }
  const nowIso = new Date().toISOString()
  const retake = readRetake(s.config)
  const counts = retake ? (retake.counted ?? retakeCounts(retake.after, nowIso)) : true
  if (s.status !== 'finished') {
    const config = retake ? { ...(s.config as object), retake: { ...retake, counted: counts } } : s.config
    const { error } = await admin.from('sessions').update({ status: 'finished', finished_at: nowIso, config }).eq('id', s.id)
    if (error) return { ok: false }
  }

  const participantId = (s.config as { participantId?: string } | null)?.participantId
  if (participantId && counts) {
    const [{ data: acts }, { data: resp }] = await Promise.all([
      admin.from('lesson_activities').select('mechanic_id, position, content_set_id, content_sets(title, content_items(id, data))').eq('lesson_id', s.lesson_id),
      admin.from('item_responses').select('item_id, auto_correct, answered_at').eq('session_id', s.id),
    ])
    const byItem = new Map((resp ?? []).map(r => [r.item_id as string, r]))
    const asked = retake?.activities ? new Set(retake.activities) : null
    type A = { mechanic_id: string; position: number; content_set_id: string | null; content_sets: { title: string | null; content_items: { id: string; data: Record<string, unknown> }[] } | null }
    const playable = (a: A) => (a.content_sets?.content_items ?? []).filter(i => itemCountsForScore(a.mechanic_id, i.data))
    const rows = ((acts ?? []) as unknown as A[])
      .filter(a => playable(a).length > 0 && (!asked || asked.has(a.position)))
      .map(a => {
        const items = playable(a)
        const answered = items.map(i => byItem.get(i.id)).filter(Boolean)
        const correct = answered.filter(r => r!.auto_correct === true).length
        const last = answered.map(r => r!.answered_at as string).sort().pop() ?? null
        return {
          answeredCount: answered.length,
          row: {
            session_id: s.id, host_id: s.host_id, lesson_id: s.lesson_id, set_id: a.content_set_id,
            mechanic_id: a.mechanic_id, activity_index: a.position, activity_title: a.content_sets?.title ?? '',
            participant_id: participantId, participant_name: (me.fullName || 'Учень').slice(0, 60), student_id: me.user.id,
            score: correct, correct, incorrect: items.length - correct, total: items.length,
            answered_at: last, session_started_at: s.started_at, homework_id: s.homework_id,
          },
        }
      })
      // Finished early: an activity never opened says nothing about the skill.
      .filter(r => r.answeredCount > 0)
      .map(r => r.row)
    if (rows.length) {
      const first = await admin.from('live_lesson_results').upsert(rows, { onConflict: 'session_id,participant_id,activity_index' })
      if (first.error) console.error('[finishHomework] results not saved:', first.error.message)
    }
  }
  revalidatePath('/student')
  revalidatePath(`/student/homework/${s.homework_id}`)
  return { ok: true }
}

/**
 * Per-lesson homework (144): «Create homework» in the lesson editor. A new
 * private lesson of the same owner, linked with homework_for; the author
 * then adds exercises in its own editor.
 */
export async function createHomeworkLesson(lessonId: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const me = await getCurrentProfile()
  if (!me || !canUseTutorCabinet(me.role) || !UUID_RE.test(lessonId)) return { ok: false, error: 'Not allowed.' }
  const problem = await homeworkTargetProblem(me.user.id, lessonId)
  if (problem) return { ok: false, error: problem.replace(/^"homework_for": /, '') }
  const admin = createAdminClient()
  const { data: parent } = await admin.from('lessons').select('title, language, level').eq('id', lessonId).maybeSingle()
  if (!parent) return { ok: false, error: 'Not found.' }
  const { data, error } = await admin.from('lessons').insert({
    owner_id: me.user.id,
    title: `${String(parent.title).slice(0, 88)} — Homework`,
    language: parent.language ?? null,
    level: parent.level ?? null,
    visibility: 'private',
    homework_for: lessonId,
  }).select('id').single()
  if (error || !data) return { ok: false, error: /homework_for/.test(error?.message ?? '') ? 'Run migration 144 first.' : 'Could not create.' }
  revalidatePath(`/tutor/lessons/${lessonId}/edit`)
  return { ok: true, id: data.id as string }
}
