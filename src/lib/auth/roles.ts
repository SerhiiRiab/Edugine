// Roles — see supabase/migrations/084_roles_and_student_profiles.sql.
// Pure helpers only (safe to import from client and server code).

export const ROLES = ['student', 'tutor', 'coordinator', 'admin'] as const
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
  }
}

/** Tutor cabinet: lesson building and live sessions. School staff use it too. */
export function canUseTutorCabinet(role: Role): boolean {
  return role === 'tutor' || role === 'coordinator' || role === 'admin'
}

/** School cabinet: students, maps, roles. */
export function canUseSchoolCabinet(role: Role): boolean {
  return role === 'coordinator' || role === 'admin'
}

/**
 * Mirrors set_user_role() in 084 so the UI only offers changes the DB will
 * accept. The DB function is the actual guard.
 */
export function assignableRoles(callerRole: Role, callerId: string, target: { id: string; role: Role }): Role[] {
  if (callerRole === 'admin') {
    if (target.id === callerId) return ['admin']
    return [...ROLES]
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
}

export const GOALS = ['job', 'relocation', 'exam', 'self'] as const
export type Goal = (typeof GOALS)[number]

/** Student-facing (Ukrainian), used on /start and /student. */
export const GOAL_LABELS: Record<Goal, string> = {
  job: 'Робота',
  relocation: 'Переїзд',
  exam: 'Екзамен',
  self: 'Для себе',
}

/** Staff-facing (English), used in the school cabinet. */
export const GOAL_LABELS_EN: Record<Goal, string> = {
  job: 'Job',
  relocation: 'Relocation',
  exam: 'Exam',
  self: 'For myself',
}

export function isGoal(value: unknown): value is Goal {
  return typeof value === 'string' && (GOALS as readonly string[]).includes(value)
}

/** Bump when the consent wording on /start changes. */
export const CONSENT_VERSION = '2026-12-v1'
