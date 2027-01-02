// Roles — see supabase/migrations/084_roles_and_student_profiles.sql.
// Pure helpers only (safe to import from client and server code).

export const ROLES = ['student', 'tutor', 'coordinator', 'admin', 'hr'] as const
export type Role = (typeof ROLES)[number]

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value)
}

/** Profiles created before roles existed default to tutor in the DB too. */
export function toRole(value: unknown): Role {
  return isRole(value) ? value : 'tutor'
}

/** Where each role lands after sign-in (and when it opens someone else's cabinet). */
export function homePathForRole(role: Role): string {
  switch (role) {
    case 'student':     return '/student'
    case 'coordinator': return '/school'
    case 'admin':       return '/school'
    case 'tutor':       return '/tutor/dashboard'
    case 'hr':          return '/hr'
  }
}

/** Tutor cabinet: lesson building and live sessions. School staff use it too. */
export function canUseTutorCabinet(role: Role): boolean {
  return role === 'tutor' || role === 'coordinator' || role === 'admin'
}

/** The company HR cabinet (stage 16, 164): reports on their company's
 *  employees only. HR is invited from the company card, never assigned in
 *  the Users table. */
export function canUseHrCabinet(role: Role): boolean {
  return role === 'hr'
}

/** School cabinet: students, maps, roles. */
export function canUseSchoolCabinet(role: Role): boolean {
  return role === 'coordinator' || role === 'admin'
}

/** Turning a lesson into a public student test (/test/<slug>): admin only. */
export function canManageStudentTests(role: Role): boolean {
  return role === 'admin'
}

/** Personal API keys for lesson import (095): admin only. A key of anyone
 *  else (or of an admin who lost the role) is refused by the API. */
export function canManageApiKeys(role: Role): boolean {
  return role === 'admin'
}

/** School student groups on /school/groups (109): coordinators and admins
 *  create them, add students and name the tutor (owner's rule). Tutors only
 *  see their own groups. */
export function canManageStudentGroups(role: Role): boolean {
  return role === 'coordinator' || role === 'admin'
}

/**
 * Inviting registered students to a live session (107): every host
 * (owner's choice, 2026-12-18) — but only their own students (trial
 * requests naming them + groups the school gave them; `isOwnStudent`).
 */
export function canInviteStudentsToSession(role: Role): boolean {
  return role === 'tutor' || role === 'coordinator' || role === 'admin'
}

/** The Teachers page (15д, owner 2027-01-02: «координатор теж»): add a
 *  teacher, mark / unmark Englobal, hand students over, block and restore
 *  sign-in. Coordinators and admins. Role changes stay with set_user_role(). */
export function canManageTeachers(role: Role): boolean {
  return role === 'coordinator' || role === 'admin'
}

/** Marking a tutor as one of the englobal school's own (113): admin only. */
export function canManageSchoolTutors(role: Role): boolean {
  return role === 'admin'
}

/**
 * The school's own staff (113): coordinators and admins always; a tutor only
 * when an admin marked them (profiles.school_tutor). Only these can be picked
 * as the tutor of a trial request or a group.
 */
export function isSchoolStaff(role: Role, schoolTutor: boolean | null | undefined): boolean {
  if (role === 'coordinator' || role === 'admin') return true
  return role === 'tutor' && schoolTutor === true
}

/** Sharing school programs with Englobal tutors, read-only (114):
 *  coordinators and admins (owner's choice, 2026-12-18). */
export function canShareSchoolPrograms(role: Role): boolean {
  return role === 'coordinator' || role === 'admin'
}

/** Competency-map codes on lessons (Map codes field, 094): admin only. */
export function canManageMapCodes(role: Role): boolean {
  return role === 'admin'
}

/**
 * Mirrors set_user_role() in 084 so the UI only offers changes the DB will
 * accept. The DB function is the actual guard.
 */
export function assignableRoles(callerRole: Role, callerId: string, target: { id: string; role: Role }): Role[] {
  // HR accounts are managed on their company's card (stage 16).
  if (target.role === 'hr') return ['hr']
  if (callerRole === 'admin') {
    if (target.id === callerId) return ['admin']
    // HR is invited from a company card (it needs a company), never picked here.
    return ROLES.filter(r => r !== 'hr')
  }
  if (callerRole === 'coordinator') {
    if (target.role === 'admin') return []
    return ['student', 'tutor', 'coordinator']
  }
  return []
}

// Staff-facing (tutors and coordinators sign up from anywhere) → English.
export const ROLE_LABELS: Record<Role, string> = {
  student: 'Student',
  tutor: 'Tutor',
  coordinator: 'Coordinator',
  admin: 'Admin',
  hr: 'Company HR',
}

/** The school cabinet is Ukrainian (owner, 2027-01-02). */
export const ROLE_LABELS_UK: Record<Role, string> = {
  student: 'Студент',
  tutor: 'Викладач',
  coordinator: 'Координатор',
  admin: 'Адмін',
  hr: 'HR компанії',
}

// Why the student learns English — optional, any number (085). Keep in
// sync with profiles_goals_check.
export const GOALS = ['job', 'relocation', 'exam', 'travel', 'study', 'people', 'content', 'self', 'other'] as const
export type Goal = (typeof GOALS)[number]

/** Student-facing (Ukrainian), used on /start and /student. */
export const GOAL_LABELS: Record<Goal, string> = {
  job: 'Робота / кар’єра',
  relocation: 'Переїзд за кордон',
  exam: 'Іспит (IELTS, TOEFL, НМТ…)',
  travel: 'Подорожі',
  study: 'Навчання / університет',
  people: 'Спілкування з близькими',
  content: 'Фільми, книги, ігри без перекладу',
  self: 'Для себе / саморозвиток',
  other: 'Інше',
}

/** Staff-facing (English), used in the school cabinet. */
export const GOAL_LABELS_EN: Record<Goal, string> = {
  job: 'Job / career',
  relocation: 'Relocation',
  exam: 'Exam',
  travel: 'Travel',
  study: 'Study',
  people: 'Friends & family',
  content: 'Films, books, games',
  self: 'For myself',
  other: 'Other',
}

export const GOAL_NOTE_MAX = 200

/** Valid, de-duplicated goal codes in canonical order. */
export function cleanGoals(values: unknown): Goal[] {
  if (!Array.isArray(values)) return []
  return GOALS.filter((g) => values.includes(g))
}

export function isGoal(value: unknown): value is Goal {
  return typeof value === 'string' && (GOALS as readonly string[]).includes(value)
}

/** Bump when the consent wording on /start changes. */
export const CONSENT_VERSION = '2026-12-v1'
