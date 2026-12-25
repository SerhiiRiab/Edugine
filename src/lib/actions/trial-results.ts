'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canManageSchoolTutors, canUseSchoolCabinet, toRole } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { canTeachStudent } from '@/lib/tutor/access'
import { SCHOOL_NAME } from '@/lib/copy/positioning'
import { SITE_URL } from '@/lib/school/add-student-core'
import { sendLetter } from '@/lib/school/invite-server'
import { isSchoolProgram } from '@/lib/trial/result-server'
import { cleanResultInput, resultLetter, type ResultResponse } from '@/lib/trial/result-core'

// Stage 4 (135). Send: the student's tutors and coordinators / admins
// (canTeachStudent). Answer: the student, own result. Handled: coordinators /
// admins. Packages: admins. Service-role writes after these checks.

const NO_MIGRATION = 'Run migration 135 first.'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function sendTrialResult(
  studentId: string,
  input: { level: string; gaps: string[]; programId: string; packageId: string },
): Promise<{ ok: true; emailed: boolean; reason?: string } | { ok: false; error: string }> {
  const me = await getCurrentProfile()
  if (!me || !UUID_RE.test(studentId) || !(await canTeachStudent(me, studentId))) return { ok: false, error: 'Not allowed.' }
  const admin = createAdminClient()
  const { data: student } = await admin.from('profiles').select('role, full_name, email').eq('id', studentId).maybeSingle()
  if (!student || toRole(student.role) !== 'student') return { ok: false, error: 'Student not found.' }

  const { data: clusters } = await admin.from('map_clusters').select('code')
  const clean = cleanResultInput(input, new Set((clusters ?? []).map(c => c.code as string)))
  if (!clean.ok) return clean
  if (clean.programId && !(await isSchoolProgram(clean.programId))) return { ok: false, error: 'Pick one of the school’s programs.' }
  if (clean.packageId) {
    const { data: pkg } = await admin.from('school_packages').select('active').eq('id', clean.packageId).maybeSingle()
    if (!pkg?.active) return { ok: false, error: 'Pick an active package.' }
  }
  const { data: trial } = await admin
    .from('trial_requests').select('id').eq('student_id', studentId).order('created_at', { ascending: false }).limit(1).maybeSingle()

  const { error } = await admin.from('trial_results').insert({
    student_id: studentId,
    trial_request_id: trial?.id ?? null,
    created_by: me.user.id,
    level: clean.level,
    gaps: clean.gaps,
    program_id: clean.programId,
    package_id: clean.packageId,
  })
  if (error) {
    console.error('[sendTrialResult]', error.message)
    return { ok: false, error: /trial_results|relation/i.test(error.message) ? NO_MIGRATION : 'Could not save. Try again.' }
  }

  let emailed = false
  let reason: string | undefined
  const email = ((student.email as string | null) ?? '').trim()
  if (email) {
    const sent = await sendLetter(email, resultLetter((student.full_name as string | null) ?? '', `${SITE_URL}/student/result`, SCHOOL_NAME))
    emailed = sent.sent
    reason = sent.reason
  } else reason = 'The student has no email.'
  revalidatePath(`/school/students/${studentId}`)
  revalidatePath(`/tutor/students/${studentId}`)
  revalidatePath('/school', 'layout')
  return { ok: true, emailed, reason }
}

/** «Записатися» / «Хочу дзвінок» from the student's own result page. */
export async function respondToResult(resultId: string, response: ResultResponse): Promise<{ ok: boolean; error?: string }> {
  const me = await getCurrentProfile()
  if (!me || me.role !== 'student' || !UUID_RE.test(resultId)) return { ok: false, error: 'Не вдалося.' }
  if (response !== 'enroll' && response !== 'call') return { ok: false, error: 'Не вдалося.' }
  const { data, error } = await createAdminClient()
    .from('trial_results')
    .update({ response, responded_at: new Date().toISOString(), handled_at: null })
    .eq('id', resultId)
    .eq('student_id', me.user.id)
    .select('id')
  if (error || !data?.length) return { ok: false, error: 'Не вдалося зберегти. Спробуйте ще раз.' }
  revalidatePath('/student/result')
  revalidatePath('/school', 'layout')
  return { ok: true }
}

/** The school called back / enrolled them: mark the result handled (or undo). */
export async function setResultHandled(resultId: string, handled: boolean): Promise<{ ok: boolean; error?: string }> {
  const me = await getCurrentProfile()
  if (!me || !canUseSchoolCabinet(me.role) || !UUID_RE.test(resultId)) return { ok: false, error: 'Not allowed.' }
  const { error } = await createAdminClient()
    .from('trial_results').update({ handled_at: handled ? new Date().toISOString() : null }).eq('id', resultId)
  if (error) return { ok: false, error: 'Could not save.' }
  revalidatePath('/school', 'layout')
  return { ok: true }
}

// ── Packages (admins) ───────────────────────────────────────────────────────

export interface PackageInput {
  id?: string
  name: string
  lessons: string
  price: string
  description: string
  active: boolean
}

export async function savePackage(input: PackageInput): Promise<{ ok: boolean; error?: string }> {
  const me = await getCurrentProfile()
  if (!me || !canManageSchoolTutors(me.role)) return { ok: false, error: 'Only an admin can change packages.' }
  const name = (input.name ?? '').trim().slice(0, 80)
  if (!name) return { ok: false, error: 'Name the package.' }
  const lessonsRaw = (input.lessons ?? '').trim()
  const lessons = lessonsRaw ? Number(lessonsRaw) : null
  if (lessons !== null && (!Number.isInteger(lessons) || lessons < 1 || lessons > 500)) return { ok: false, error: 'Lessons: a whole number 1–500.' }
  const row = {
    name,
    lessons,
    price: (input.price ?? '').trim().slice(0, 80) || null,
    description: (input.description ?? '').trim().slice(0, 500) || null,
    active: input.active !== false,
  }
  const admin = createAdminClient()
  const { error } = input.id && UUID_RE.test(input.id)
    ? await admin.from('school_packages').update(row).eq('id', input.id)
    : await admin.from('school_packages').insert(row)
  if (error) return { ok: false, error: /school_packages|relation/i.test(error.message) ? NO_MIGRATION : 'Could not save.' }
  revalidatePath('/school/packages')
  return { ok: true }
}

export async function deletePackage(id: string): Promise<{ ok: boolean; error?: string }> {
  const me = await getCurrentProfile()
  if (!me || !canManageSchoolTutors(me.role) || !UUID_RE.test(id)) return { ok: false, error: 'Not allowed.' }
  const { error } = await createAdminClient().from('school_packages').delete().eq('id', id)
  if (error) return { ok: false, error: 'Could not delete.' }
  revalidatePath('/school/packages')
  return { ok: true }
}
