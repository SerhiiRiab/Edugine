// Pure part of missed lessons (145).

export interface AttendanceRow { session_id: string; lesson_id: string | null; host_id: string | null; invited_at: string }
export interface HappenedSession { at: string; studentIds: Set<string> }

/** Invited, the lesson happened (someone has a result), and this student has none. Newest first. */
export function missedSessions(studentId: string, invites: AttendanceRow[], happened: Map<string, HappenedSession>) {
  const out: { sessionId: string; lessonId: string; hostId: string | null; at: string }[] = []
  for (const i of invites) {
    const h = happened.get(i.session_id)
    if (!i.lesson_id || !h || h.studentIds.has(studentId)) continue
    out.push({ sessionId: i.session_id, lessonId: i.lesson_id, hostId: i.host_id, at: h.at })
  }
  return out.sort((a, b) => b.at.localeCompare(a.at))
}
