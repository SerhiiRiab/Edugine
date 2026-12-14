'use server'

import { createClient, getAuthedUser } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { after } from 'next/server'
import { trackEvent } from '@/lib/analytics/track'
import { cleanGoals, toRole, CONSENT_VERSION, GOAL_NOTE_MAX } from '@/lib/auth/roles'

export interface RegisterStudentInput {
  fullName: string
  email: string
  consent: boolean
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Escape LIKE wildcards so an email is matched literally by ilike. */
function likeLiteral(s: string): string {
  return s.replace(/[\\%_]/g, c => `\\${c}`)
}

/**
 * The account an email already belongs to, other than the signed-in user's
 * own: profiles.email (lowercase for students; ilike for staff written by
 * hand). The oldest one wins if there are already duplicates.
 */
async function otherAccountWithEmail(email: string, currentUserId: string | null): Promise<string | null> {
  const admin = createAdminClient()
  const { data } = await admin
    .from('profiles')
    .select('id')
    .ilike('email', likeLiteral(email))
    .order('created_at', { ascending: true })
  const other = (data ?? []).find(r => r.id !== currentUserId)
  return other?.id ?? null
}

async function isStudent(id: string): Promise<boolean> {
  const { data } = await createAdminClient().from('profiles').select('role').eq('id', id).maybeSingle()
  return toRole(data?.role) === 'student'
}

/**
 * Before /start creates anything: is this email already someone's account?
 * If so the browser must NOT sign in anonymously / make a new profile — it
 * sends a sign-in link to that account instead (signInWithOtp with
 * shouldCreateUser: false).
 *
 * An account made on /start keeps its email "pending" until the student
 * clicks the confirmation mail, so auth.users.email is still empty and the
 * sign-in link would not reach it. Here it is set (confirmed) on that auth
 * user (also a student account whose email is set but was never confirmed).
 * Safe: nobody gets in without the code or link from that mailbox.
 */
export async function prepareEmailSignIn(rawEmail: string): Promise<{ existing: boolean }> {
  const email = (rawEmail ?? '').trim().toLowerCase()
  if (!EMAIL_RE.test(email) || email.length > 254) return { existing: false }

  const supabase = await createClient()
  const user = await getAuthedUser(supabase)
  const id = await otherAccountWithEmail(email, user?.id ?? null)
  if (!id) return { existing: false }

  const admin = createAdminClient()
  const { data: found } = await admin.auth.admin.getUserById(id)
  const authUser = found?.user
  if (!authUser) return { existing: true }
  const pending = (authUser.email ?? '').toLowerCase() !== email
  // Same email but never confirmed: Supabase would answer signInWithOtp with
  // the «Confirm signup» letter (no code field fits it) instead of «Magic
  // Link» (code + link). Students only: staff accounts are left as they are.
  const unconfirmed = !pending && !authUser.email_confirmed_at && (await isStudent(id))
  if (pending || unconfirmed) {
    const { error } = await admin.auth.admin.updateUserById(id, { email, email_confirm: true })
    if (error) console.error('[prepareEmailSignIn] could not confirm the email on', id, error.message)
  }
  return { existing: true }
}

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

  // One account per email: if it already belongs to someone else, the form
  // should have sent a sign-in link instead (prepareEmailSignIn).
  if (await otherAccountWithEmail(email, user.id)) {
    return { error: 'Цей email уже зареєстрований. Увійдіть кодом або посиланням із листа, який ми надіслали.' }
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
  const userId = user.id
  after(() => trackEvent(userId, 'student_registered'))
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
