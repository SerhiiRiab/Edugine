'use server'

import { Resend } from 'resend'
import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet, toRole } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSchoolStaffId } from '@/lib/tutor/access'
import { writeMainTutor } from '@/lib/school/assignment-server'
import {
  cleanStudentInput,
  decideAddStudent,
  inviteFrom,
  inviteLetter,
  inviteLink,
  inviteSignInLink,
  SITE_URL,
  inviteMessage,
  resendWaitMs,
} from '@/lib/school/add-student-core'

// Stage 1a: a coordinator / admin adds a student and the student gets an
// invitation to sign in by themselves (a code on /start/login). The role is
// checked here on the server (from the DB, never the client); this action can only ever make students.

export interface InviteOutcome {
  /** The letter went out through Resend. */
  sent: boolean
  /** Why the letter didn't go, for the coordinator (Resend's own words). */
  reason?: string
  /** The address it was sent from. */
  from?: string
  /** The same invitation to paste into a messenger (always given). */
  message: string
  link: string
}

export type AddStudentResult =
  | { ok: true; studentId: string; invite: InviteOutcome }
  | { ok: false; kind: 'already_student'; studentId: string; name: string | null }
  | { ok: false; kind: 'error'; error: string }

/** Escape LIKE wildcards so an email is matched literally by ilike. */
const likeLiteral = (s: string) => s.replace(/[\\%_]/g, c => `\\${c}`)

/** A one-time sign-in link for the letter (generateLink sends nothing by
 *  itself). Null if Supabase refuses: the letter then links to the code page. */
async function oneClickLink(email: string): Promise<string | undefined> {
  try {
    const { data, error } = await createAdminClient().auth.admin.generateLink({ type: 'magiclink', email })
    const hash = data?.properties?.hashed_token
    if (error || !hash) {
      console.error('[school-students] generateLink failed:', error?.message)
      return undefined
    }
    return inviteSignInLink(email, hash)
  } catch (e) {
    console.error('[school-students] generateLink failed:', e instanceof Error ? e.message : e)
    return undefined
  }
}

/** Send the letter; never throws. */
async function sendInvite(fullName: string, email: string): Promise<{ sent: boolean; reason?: string; from: string }> {
  const from = inviteFrom(process.env.INVITE_FROM_EMAIL || process.env.CONTACT_FROM_EMAIL)
  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.error('[school-students] RESEND_API_KEY is not set: invitation not sent')
    return { sent: false, reason: 'RESEND_API_KEY is not set on the server.', from }
  }
  try {
    const letter = inviteLetter(fullName, email, SITE_URL, await oneClickLink(email))
    const { error } = await new Resend(key).emails.send({ from, to: email, subject: letter.subject, text: letter.text, html: letter.html })
    if (error) {
      console.error('[school-students] Resend error:', error)
      return { sent: false, reason: `Resend: ${error.message || error.name || 'unknown error'}`, from }
    }
    return { sent: true, from }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[school-students] invitation failed:', msg)
    return { sent: false, reason: msg, from }
  }
}

async function inviteAndMark(studentId: string, fullName: string, email: string): Promise<InviteOutcome> {
  const { sent, reason, from } = await sendInvite(fullName, email)
  if (sent) {
    const { error } = await createAdminClient()
      .from('profiles')
      .update({ invite_sent_at: new Date().toISOString() })
      .eq('id', studentId)
    // Before migration 132 there is no column: the letter still went.
    if (error) console.error('[school-students] invite_sent_at not saved:', error.message)
  }
  return { sent, reason, from, message: inviteMessage(fullName, email), link: inviteLink(email) }
}

export async function addStudentByStaff(input: { fullName: string; email: string; tutorId?: string | null }): Promise<AddStudentResult> {
  const me = await getCurrentProfile()
  if (!me || !canUseSchoolCabinet(me.role)) return { ok: false, kind: 'error', error: 'Only coordinators and admins can add students.' }
  const clean = cleanStudentInput(input?.fullName, input?.email)
  if ('error' in clean) return { ok: false, kind: 'error', error: clean.error }
  const { fullName, email } = clean
  // Optional main tutor (1b): only one of the school's staff.
  const tutorId = input?.tutorId || null
  if (tutorId && !(await isSchoolStaffId(tutorId))) return { ok: false, kind: 'error', error: 'Pick one of the school’s tutors.' }

  const admin = createAdminClient()
  const { data: existing, error: lookupError } = await admin
    .from('profiles')
    .select('id, role, full_name')
    .ilike('email', likeLiteral(email))
    .order('created_at', { ascending: true })
  if (lookupError) {
    console.error('[addStudentByStaff] lookup failed:', lookupError.message)
    return { ok: false, kind: 'error', error: 'Could not check the email. Try again.' }
  }

  const decision = decideAddStudent((existing ?? []).map(p => ({ id: p.id, role: toRole(p.role) })))
  if (decision.kind === 'staff') return { ok: false, kind: 'error', error: 'This email belongs to a staff account.' }
  if (decision.kind === 'student') {
    const row = (existing ?? []).find(p => p.id === decision.id)
    return { ok: false, kind: 'already_student', studentId: decision.id, name: (row?.full_name as string | null) ?? null }
  }

  // New account. Confirmed email, no password: the student signs in with a
  // code sent to this address. handle_new_user (084) makes the profile with
  // role 'tutor' for a non-anonymous user, so it is set to student below.
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: fullName, signup_source: 'school' },
  })
  if (createError || !created?.user) {
    console.error('[addStudentByStaff] createUser failed:', createError?.message)
    // An auth user with this email but no profile (an old broken sign-up).
    if (createError && /already|registered|exists/i.test(createError.message)) {
      return { ok: false, kind: 'error', error: 'An account with this email already exists but has no profile. Ask the admin to check it.' }
    }
    return { ok: false, kind: 'error', error: 'Could not create the account. Try again.' }
  }
  const studentId = created.user.id

  const now = new Date().toISOString()
  const base = { id: studentId, role: 'student', full_name: fullName, email, signup_source: 'school' }
  const added = { ...base, added_by: me.user.id, added_at: now }
  // Learning from day one (1b, 133); the main tutor is logged separately.
  let { error: profileError } = await admin
    .from('profiles')
    .upsert({ ...added, student_status: 'learning' }, { onConflict: 'id' })
  // Before migrations 133 / 132: still make the student.
  if (profileError && /student_status|column/i.test(profileError.message)) {
    ;({ error: profileError } = await admin.from('profiles').upsert(added, { onConflict: 'id' }))
  }
  if (profileError && /added_by|added_at|column/i.test(profileError.message)) {
    ;({ error: profileError } = await admin.from('profiles').upsert(base, { onConflict: 'id' }))
  }
  if (profileError) {
    console.error('[addStudentByStaff] profile write failed:', profileError.message)
    // Don't leave a nameless «tutor» behind.
    const { error: delError } = await admin.auth.admin.deleteUser(studentId)
    if (delError) console.error('[addStudentByStaff] could not delete', studentId, delError.message)
    return { ok: false, kind: 'error', error: 'Could not save the student. Nothing was created; try again.' }
  }

  if (tutorId) {
    const t = await writeMainTutor(studentId, tutorId, me.user.id)
    if (!t.ok) console.error('[addStudentByStaff] main tutor not saved:', t.error)
  }

  const invite = await inviteAndMark(studentId, fullName, email)
  revalidatePath('/school/students')
  return { ok: true, studentId, invite }
}

export type ResendInviteResult = { ok: true; invite: InviteOutcome } | { ok: false; error: string }

/** «Send invitation again»: any student with an email, at most every 2 minutes. */
export async function resendStudentInvite(studentId: string): Promise<ResendInviteResult> {
  const me = await getCurrentProfile()
  if (!me || !canUseSchoolCabinet(me.role)) return { ok: false, error: 'Only coordinators and admins can send invitations.' }
  if (typeof studentId !== 'string' || !studentId) return { ok: false, error: 'Student not found.' }

  const admin = createAdminClient()
  let { data: p, error } = await admin
    .from('profiles')
    .select('id, role, full_name, email, invite_sent_at')
    .eq('id', studentId)
    .maybeSingle()
  if (error) {
    // Before migration 132: no invite_sent_at, no 2-minute limit.
    ;({ data: p, error } = await admin.from('profiles').select('id, role, full_name, email').eq('id', studentId).maybeSingle())
  }
  if (error || !p || toRole(p.role) !== 'student') return { ok: false, error: 'Student not found.' }
  const email = ((p.email as string | null) ?? '').trim().toLowerCase()
  if (!email) return { ok: false, error: 'This student has no email.' }

  const wait = resendWaitMs((p as { invite_sent_at?: string | null }).invite_sent_at ?? null, Date.now())
  if (wait > 0) return { ok: false, error: `Sent less than 2 minutes ago. Try again in ${Math.ceil(wait / 1000)} s.` }

  const invite = await inviteAndMark(p.id as string, (p.full_name as string | null) ?? 'Student', email)
  revalidatePath('/school/students')
  revalidatePath(`/school/students/${studentId}`)
  return { ok: true, invite }
}
