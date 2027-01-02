'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageTeachers, toRole } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSchoolStaffId } from '@/lib/tutor/access'
import { writeMainTutor } from '@/lib/school/assignment-server'
import { oneTimeTokenHash, sendLetter } from '@/lib/school/invite-server'
import { cleanStudentInput, resendWaitMs, SITE_URL } from '@/lib/school/add-student-core'
import { toReview } from '@/lib/school/teachers-core'
import { loadTeachers } from '@/lib/school/teachers'
import { decideAddTeacher, teacherLetter, teacherLoginLink, teacherMessage, teacherSignInLink } from '@/lib/school/teachers-core'
import type { InviteOutcome } from './school-students'

// Stage 1c: admins (and coordinators since 15д) add the school's teachers, switch them off (handing
// their students over) and block sign-in. Checked here on the server.

const likeLiteral = (s: string) => s.replace(/[\\%_]/g, c => `\\${c}`)

async function requireAdmin() {
  const me = await getCurrentProfile()
  return me && canManageTeachers(me.role) ? me : null
}

const refresh = () => {
  revalidatePath('/school/teachers')
  revalidatePath('/school', 'layout')
  revalidatePath('/school/students')
  revalidatePath('/school/groups')
}

async function inviteTeacher(id: string, fullName: string, email: string): Promise<InviteOutcome> {
  const hash = await oneTimeTokenHash(email)
  const { sent, reason, from } = await sendLetter(email, teacherLetter(fullName, email, SITE_URL, hash ? teacherSignInLink(email, hash) : undefined))
  if (sent) {
    const { error } = await createAdminClient().from('profiles').update({ invite_sent_at: new Date().toISOString() }).eq('id', id)
    if (error) console.error('[school-teachers] invite_sent_at not saved:', error.message)
  }
  return { sent, reason, from, message: teacherMessage(fullName, email), link: teacherLoginLink() }
}

export type AddTeacherResult =
  | { ok: true; kind: 'created'; id: string; invite: InviteOutcome }
  | { ok: true; kind: 'marked'; id: string; name: string | null }
  | { ok: false; kind: 'already'; id: string; name: string | null }
  | { ok: false; kind: 'error'; error: string }

/** «Add teacher»: a new account (tutor, Englobal) + the letter; an existing
 *  self-registered tutor is only marked Englobal. Never touches students. */
export async function addTeacher(input: { fullName: string; email: string }): Promise<AddTeacherResult> {
  const me = await requireAdmin()
  if (!me) return { ok: false, kind: 'error', error: 'Додавати викладачів можуть лише координатори й адміни.' }
  const clean = cleanStudentInput(input?.fullName, input?.email)
  if ('error' in clean) return { ok: false, kind: 'error', error: clean.error }
  const { fullName, email } = clean

  const admin = createAdminClient()
  const { data: existing, error: lookupError } = await admin
    .from('profiles')
    .select('id, role, full_name, school_tutor')
    .ilike('email', likeLiteral(email))
  if (lookupError) return { ok: false, kind: 'error', error: 'Не вдалося перевірити email. Спробуйте ще раз.' }

  const decision = decideAddTeacher((existing ?? []).map(p => ({ id: p.id, role: toRole(p.role), school_tutor: p.school_tutor as boolean | null })))
  const nameOf = (id: string) => ((existing ?? []).find(p => p.id === id)?.full_name as string | null) ?? null
  if (decision.kind === 'student') return { ok: false, kind: 'error', error: 'Цей email належить студенту. Студента тут не можна зробити викладачем.' }
  if (decision.kind === 'already') return { ok: false, kind: 'already', id: decision.id, name: nameOf(decision.id) }
  if (decision.kind === 'mark') {
    const { error } = await admin.from('profiles').update({ school_tutor: true }).eq('id', decision.id)
    if (error) return { ok: false, kind: 'error', error: 'Не вдалося позначити викладачем школи. Спробуйте ще раз.' }
    refresh()
    return { ok: true, kind: 'marked', id: decision.id, name: nameOf(decision.id) }
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: fullName, signup_source: 'school' },
  })
  if (createError || !created?.user) {
    console.error('[addTeacher] createUser failed:', createError?.message)
    if (createError && /already|registered|exists/i.test(createError.message)) {
      return { ok: false, kind: 'error', error: 'Акаунт із цим email уже існує, але без профілю. Перевірте його в Supabase.' }
    }
    return { ok: false, kind: 'error', error: 'Не вдалося створити акаунт. Спробуйте ще раз.' }
  }
  const id = created.user.id
  const base = { id, role: 'tutor', full_name: fullName, email, signup_source: 'school', school_tutor: true }
  let { error: profileError } = await admin
    .from('profiles')
    .upsert({ ...base, added_by: me.user.id, added_at: new Date().toISOString() }, { onConflict: 'id' })
  if (profileError && /added_by|added_at|column/i.test(profileError.message)) {
    ;({ error: profileError } = await admin.from('profiles').upsert(base, { onConflict: 'id' }))
  }
  if (profileError) {
    console.error('[addTeacher] profile write failed:', profileError.message)
    const { error: delError } = await admin.auth.admin.deleteUser(id)
    if (delError) console.error('[addTeacher] could not delete', id, delError.message)
    return { ok: false, kind: 'error', error: 'Could not save the teacher. Nothing was created; try again.' }
  }

  const invite = await inviteTeacher(id, fullName, email)
  refresh()
  return { ok: true, kind: 'created', id, invite }
}

async function loadTutor(id: string) {
  if (typeof id !== 'string' || !id) return null
  const { data } = await createAdminClient().from('profiles').select('id, role, full_name, email, school_tutor').eq('id', id).maybeSingle()
  return data && toRole(data.role) === 'tutor' ? data : null
}

export type ResendTeacherResult = { ok: true; invite: InviteOutcome } | { ok: false; error: string }

/** Send the teacher's letter again (a fresh one-click link), every 2 minutes at most. */
export async function resendTeacherInvite(id: string): Promise<ResendTeacherResult> {
  const me = await requireAdmin()
  if (!me) return { ok: false, error: 'Надсилати запрошення може лише адмін.' }
  const t = await loadTutor(id)
  if (!t) return { ok: false, error: 'Викладача не знайдено.' }
  const email = ((t.email as string | null) ?? '').trim().toLowerCase()
  if (!email) return { ok: false, error: 'У викладача немає email.' }
  const { data: sentRow } = await createAdminClient().from('profiles').select('invite_sent_at').eq('id', id).maybeSingle()
  const wait = resendWaitMs((sentRow?.invite_sent_at as string | null) ?? null, Date.now())
  if (wait > 0) return { ok: false, error: `Надіслано менш ніж 2 хвилини тому. Спробуйте ще раз через ${Math.ceil(wait / 1000)} s.` }
  const invite = await inviteTeacher(id, (t.full_name as string | null) ?? 'Teacher', email)
  return { ok: true, invite }
}

type Result = { ok: true; moved?: { students: number; groups: number; trials: number } } | { ok: false; error: string }

const OPEN_TRIAL = ['new', 'contacted', 'scheduled']

/**
 * Switch a tutor off: hand their main students, groups and open trial
 * requests to `transferTo` (or leave them without a tutor), then unmark
 * them Englobal. They keep the ordinary tutor product unless blocked.
 */
export async function disableTeacher(id: string, transferTo: string | null): Promise<Result> {
  const me = await requireAdmin()
  if (!me) return { ok: false, error: 'Це можуть лише координатори й адміни.' }
  if (id === me.user.id) return { ok: false, error: 'Не можна вимкнути самого себе.' }
  const t = await loadTutor(id)
  if (!t) return { ok: false, error: 'Тут можна вимкнути лише викладачів. Роль координатора спершу змініть у «Студенти → Усі акаунти».' }
  const to = transferTo || null
  if (to && (to === id || !(await isSchoolStaffId(to)))) return { ok: false, error: 'Оберіть іншого викладача школи.' }

  const admin = createAdminClient()
  const moved = { students: 0, groups: 0, trials: 0 }
  const { data: mains, error: mainError } = await admin.from('profiles').select('id').eq('tutor_id', id)
  if (!mainError) {
    for (const s of mains ?? []) {
      const r = await writeMainTutor(s.id as string, to, me.user.id)
      if (!r.ok) return { ok: false, error: `Зупинено: ${r.error} Після цього нічого не змінено: передано студентів — ${moved.students}.` }
      moved.students++
    }
  }
  const { data: groups } = await admin.from('student_groups').update({ tutor_id: to }).eq('tutor_id', id).select('id')
  moved.groups = groups?.length ?? 0
  const { data: trials } = await admin.from('trial_requests').update({ tutor_id: to }).eq('tutor_id', id).in('status', OPEN_TRIAL).select('id')
  moved.trials = trials?.length ?? 0

  const { error } = await admin.from('profiles').update({ school_tutor: false }).eq('id', id)
  if (error) return { ok: false, error: 'Студентів передано, але позначку викладача школи зняти не вдалося. Спробуйте ще раз.' }
  refresh()
  return { ok: true, moved }
}

/** Mark a tutor Englobal again (from the «Not Englobal» part of the list). */
export async function enableTeacher(id: string): Promise<Result> {
  const me = await requireAdmin()
  if (!me) return { ok: false, error: 'Це можуть лише координатори й адміни.' }
  const t = await loadTutor(id)
  if (!t) return { ok: false, error: 'Викладача не знайдено.' }
  const { error } = await createAdminClient().from('profiles').update({ school_tutor: true }).eq('id', id)
  if (error) return { ok: false, error: 'Не вдалося зберегти. Спробуйте ще раз.' }
  refresh()
  return { ok: true }
}

/** Block or unblock signing in at all (a tutor, never yourself). */
export async function setTeacherBlocked(id: string, blocked: boolean): Promise<Result> {
  const me = await requireAdmin()
  if (!me) return { ok: false, error: 'Це можуть лише координатори й адміни.' }
  if (id === me.user.id) return { ok: false, error: 'You can’t block yourself.' }
  const t = await loadTutor(id)
  if (!t) return { ok: false, error: 'Only tutors can be blocked here.' }
  const { error } = await createAdminClient().auth.admin.updateUserById(id, { ban_duration: blocked ? '876000h' : 'none' })
  if (error) {
    console.error('[setTeacherBlocked]', error.message)
    return { ok: false, error: 'Не вдалося зберегти. Спробуйте ще раз.' }
  }
  refresh()
  return { ok: true }
}

/** «Block all others» (15д): every old tutor account that is not the
 *  school's and not blocked yet. Their data stays; «Restore access» any time. */
export async function blockUnreviewedTutors(): Promise<Result & { blocked?: number }> {
  const me = await requireAdmin()
  if (!me) return { ok: false, error: 'Це можуть лише координатори й адміни.' }
  const rows = toReview(await loadTeachers({ everyTutor: true })).filter(r => r.id !== me.user.id)
  const admin = createAdminClient()
  let blocked = 0
  for (const r of rows) {
    const { error } = await admin.auth.admin.updateUserById(r.id, { ban_duration: '876000h' })
    if (error) {
      console.error('[blockUnreviewedTutors]', r.id, error.message)
      refresh()
      return { ok: false, error: `Зупинено після ${blocked} з ${rows.length}. Спробуйте ще раз.` }
    }
    blocked++
  }
  refresh()
  return { ok: true, blocked }
}
