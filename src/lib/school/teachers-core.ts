// Stage 1c: the school's Teachers page. Pure rules, tested.
import { SCHOOL_NAME } from '@/lib/copy/positioning'
import { SITE_URL } from './add-student-core'

/** What «Add teacher» does with an email. */
export type AddTeacherDecision =
  | { kind: 'new' }
  /** A tutor who signed up by themselves: mark them Englobal, no new account. */
  | { kind: 'mark'; id: string }
  /** Already school staff (coordinator, admin or a marked tutor). */
  | { kind: 'already'; id: string }
  /** A student's email: refused, role untouched. */
  | { kind: 'student'; id: string }

export function decideAddTeacher(existing: { id: string; role: string | null; school_tutor: boolean | null }[]): AddTeacherDecision {
  const staff = existing.find(p => p.role === 'coordinator' || p.role === 'admin' || (p.role === 'tutor' && p.school_tutor))
  if (staff) return { kind: 'already', id: staff.id }
  const tutor = existing.find(p => p.role === 'tutor')
  if (tutor) return { kind: 'mark', id: tutor.id }
  const student = existing.find(p => p.role === 'student')
  if (student) return { kind: 'student', id: student.id }
  return { kind: 'new' }
}

/** The one-click button in the teacher's letter (token from generateLink). */
export function teacherSignInLink(email: string, tokenHash: string, base = SITE_URL): string {
  return `${base}/invite?token_hash=${encodeURIComponent(tokenHash)}&email=${encodeURIComponent(email)}`
}

/** The ordinary sign-in page for staff. */
export function teacherLoginLink(base = SITE_URL): string {
  return `${base}/login`
}

const firstName = (fullName: string) => fullName.trim().split(/\s+/)[0] || fullName
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The teacher's invitation, English (staff UI is English). */
export function teacherLetter(fullName: string, email: string, base = SITE_URL, signInLink?: string) {
  const link = signInLink ?? teacherLoginLink(base)
  const name = firstName(fullName)
  const intro = `${SCHOOL_NAME} has created a teacher account for you on our teaching platform: live lessons and students' English maps.`
  const how = signInLink
    ? `Press «Sign in» and you are in. Later, sign in at ${teacherLoginLink(base)} with ${email}: choose «Send magic link instead» to get a code by email, or set a password in Settings.`
    : `Open ${teacherLoginLink(base)}, choose «Send magic link instead» and enter ${email}: you will get a sign-in code by email. You can set a password in Settings.`
  const text = [`Hello ${name},`, '', intro, '', `Sign in: ${link}`, '', how, '', SCHOOL_NAME].join('\n')
  const html = `<!DOCTYPE html><html lang="en"><body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#1e293b">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px">
<p style="font-size:16px;margin:0 0 16px">Hello ${esc(name)},</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 20px">${esc(intro)}</p>
<p style="margin:0 0 24px"><a href="${esc(link)}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:10px">Sign in</a></p>
<p style="font-size:14px;line-height:1.5;color:#475569;margin:0 0 20px">${esc(how)}</p>
<p style="font-size:14px;color:#475569;margin:0">${SCHOOL_NAME}</p>
</div></body></html>`
  return { subject: `Your ${SCHOOL_NAME} teacher account`, text, html }
}

/** The same, to paste into a messenger (no token). */
export function teacherMessage(fullName: string, email: string, base = SITE_URL): string {
  return [
    `Hello ${firstName(fullName)}! ${SCHOOL_NAME} has created a teacher account for you.`,
    `Sign in: ${teacherLoginLink(base)}`,
    `Choose «Send magic link instead» and enter ${email}: a sign-in code comes by email.`,
  ].join('\n')
}

export interface TeacherRow {
  id: string
  name: string
  email: string | null
  role: 'tutor' | 'coordinator' | 'admin'
  /** Counts as school staff now (coordinator / admin, or a marked tutor). */
  school: boolean
  mainStudents: number
  trialStudents: number
  groupStudents: number
  groups: number
  lastSignInAt: string | null
  blocked: boolean
  addedAt: string | null
}

/** Who may be switched off / blocked on this page: tutors only, never yourself. */
export function canDisableTeacher(row: Pick<TeacherRow, 'id' | 'role'>, meId: string): boolean {
  return row.role === 'tutor' && row.id !== meId
}

/** Students the tutor would leave behind when switched off. */
export function studentsToHandOver(row: Pick<TeacherRow, 'mainStudents' | 'groups'>): boolean {
  return row.mainStudents > 0 || row.groups > 0
}

/** School staff first (admins, coordinators, tutors), then by name. */
export function sortTeachers<T extends Pick<TeacherRow, 'name' | 'role' | 'school'>>(rows: T[]): T[] {
  const rank = { admin: 0, coordinator: 1, tutor: 2 } as const
  return [...rows].sort((a, b) => Number(b.school) - Number(a.school) || rank[a.role] - rank[b.role] || a.name.localeCompare(b.name))
}

/** A teacher's regular week (15д): weekly slots running today and not
 *  paused — one-off lessons and ended / future slots don't count. */
export function weeklyLoad(
  slots: { weekday: number; startTime: string; endTime: string; startsOn: string | null; endsOn: string | null; pause?: { from: string; until: string | null } | null }[],
  today: string,
): { lessons: number; minutes: number } {
  const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
  let lessons = 0, minutes = 0
  for (const s of slots) {
    if (s.startsOn && s.startsOn === s.endsOn) continue
    if (s.endsOn && s.endsOn < today) continue
    if (s.startsOn && s.startsOn > today) continue
    if (s.pause && today >= s.pause.from && (!s.pause.until || today <= s.pause.until)) continue
    lessons++
    minutes += Math.max(0, mins(s.endTime) - mins(s.startTime))
  }
  return { lessons, minutes }
}

/** Old tutor accounts to review (15д): not the school's, tutors only, not
 *  yet blocked. «Block all others» blocks exactly these. */
export function toReview<T extends Pick<TeacherRow, 'role' | 'school' | 'blocked'>>(rows: T[]): T[] {
  return rows.filter(r => r.role === 'tutor' && !r.school && !r.blocked)
}
