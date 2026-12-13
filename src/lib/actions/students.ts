'use server'

import { createClient, getAuthedUser } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { cleanGoals, toRole, CONSENT_VERSION, GOAL_NOTE_MAX } from '@/lib/auth/roles'

export interface RegisterStudentInput {
  fullName: string
  email: string
  consent: boolean
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Self-registration from /start. The browser has already signed in
 * anonymously (supabase.auth.signInAnonymously), so the student can start
 * right away without opening their mailbox; handle_new_user (084) made the
 * profile row with role 'student'. This fills it in. Linking the email to
 * the auth user (the link that lets them come back from another device) is
 * done by the browser afterwards with updateUser({ email }).
 */
export async function registerStudent(input: RegisterStudentInput): Promise<{ error?: string }> {
  const fullName = (input.fullName ?? '').trim().replace(/\s+/g, ' ')
  const email = (input.email ?? '').trim().toLowerCase()

  if (fullName.length < 2 || fullName.length > 100) return { error: 'Вкажіть ім’я (від 2 до 100 символів).' }
  if (!EMAIL_RE.test(email) || email.length > 254) return { error: 'Перевірте email.' }
  if (input.consent !== true) return { error: 'Потрібна згода на обробку даних.' }

  const supabase = await createClient()
  const user = await getAuthedUser(supabase)
  if (!user) return { error: 'Сесія не створена. Оновіть сторінку і спробуйте ще раз.' }

  const admin = createAdminClient()
  const { data: existing } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  // Only students register here. A signed-in tutor/coordinator must not have
  // their own profile overwritten by this form.
  if (existing && toRole(existing.role) !== 'student') {
    return { error: 'Ви увійшли як викладач або координатор. Вийдіть, щоб пройти тест як студент.' }
  }
  if (!existing && !user.is_anonymous) {
    return { error: 'Не вдалося знайти профіль. Спробуйте ще раз.' }
  }

  const fields = {
    full_name: fullName,
    email,
    consent_at: new Date().toISOString(),
    consent_version: CONSENT_VERSION,
  }

  // Service role: the row may be missing if handle_new_user failed, and the
  // insert must set role = 'student', which end users can't do themselves.
  const { error } = existing
    ? await admin.from('profiles').update(fields).eq('id', user.id)
    : await admin.from('profiles').insert({ id: user.id, role: 'student', ...fields })

  if (error) {
    console.error('[registerStudent] profile write failed:', error.message)
    return { error: 'Не вдалося зберегти дані. Спробуйте ще раз.' }
  }
  return {}
}

/**
 * Goals step (/student/goals) — right after registration, and any time later
 * from the cabinet. Optional: an empty list is a valid answer.
 */
export async function updateStudentGoals(goals: string[], goalNote?: string): Promise<{ error?: string }> {
  const clean = cleanGoals(goals)
  const note = clean.includes('other')
    ? (goalNote ?? '').trim().replace(/\s+/g, ' ').slice(0, GOAL_NOTE_MAX) || null
    : null

  const supabase = await createClient()
  const user = await getAuthedUser(supabase)
  if (!user) return { error: 'Сесія завершилась. Увійдіть ще раз.' }

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!profile || toRole(profile.role) !== 'student') return { error: 'Доступно лише студентам.' }

  const { error } = await admin.from('profiles').update({ goals: clean, goal_note: note }).eq('id', user.id)
  if (error) {
    console.error('[updateStudentGoals] failed:', error.message)
    return { error: 'Не вдалося зберегти. Спробуйте ще раз.' }
  }
  return {}
}
