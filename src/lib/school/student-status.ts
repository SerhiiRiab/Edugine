// Stage 1b: a student's main tutor and status in the school. Pure, tested.
// Stored in profiles.tutor_id / profiles.student_status (133); NULL status =
// not enrolled yet (signed up by themselves / trial only).

export const STUDENT_STATUSES = ['not_enrolled', 'learning', 'paused', 'left'] as const
export type StudentStatus = (typeof STUDENT_STATUSES)[number]

export const STUDENT_STATUS_LABELS: Record<StudentStatus, string> = {
  not_enrolled: 'Not enrolled yet',
  learning: 'Learning',
  paused: 'Paused',
  left: 'Left',
}

export const STUDENT_STATUS_LABELS_UK: Record<StudentStatus, string> = {
  not_enrolled: 'Ще не записаний',
  learning: 'Навчається',
  paused: 'Пауза',
  left: 'Пішов',
}

export function isStudentStatus(v: unknown): v is StudentStatus {
  return typeof v === 'string' && (STUDENT_STATUSES as readonly string[]).includes(v)
}

/** NULL or anything unknown reads as «not enrolled yet». */
export function readStudentStatus(v: unknown): StudentStatus {
  return isStudentStatus(v) ? v : 'not_enrolled'
}

/** What goes into the column: NULL for «not enrolled yet». */
export function storedStatus(s: StudentStatus): string | null {
  return s === 'not_enrolled' ? null : s
}

/** A student who left is hidden from tutors (their list, invitations, map);
 *  their data stays and they can still use their own cabinet. */
export function tutorMaySee(status: StudentStatus): boolean {
  return status !== 'left'
}

/** List filter values. `active` (the default) = every status but «left». */
export type StatusFilter = 'active' | 'all' | StudentStatus
export function readStatusFilter(v: unknown): StatusFilter {
  return v === 'all' || isStudentStatus(v) ? v : 'active'
}

/** Tutor filter: 'all', 'none' (no tutor at all) or a staff id. */
export function matchesTutorStatus(
  row: { tutorId: string | null; status: StudentStatus },
  tutor: string,
  status: StatusFilter,
): boolean {
  if (status === 'active' ? row.status === 'left' : status !== 'all' && row.status !== status) return false
  if (tutor === 'none') return row.tutorId === null
  if (tutor && tutor !== 'all') return row.tutorId === tutor
  return true
}
