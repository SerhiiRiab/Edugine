import 'server-only'
import { kyivDate } from './core'
import { myMoveRequests } from './move-requests'
import { loadOccurrences, loadSlots } from './server'
import { loadTrialLessons } from './trials'
import type { StudentScheduleItem } from '@/components/student/student-schedule'

/** The student's timetable: weekly slots and the next two weeks (trial lesson included). null = nothing to show. */
export async function loadStudentSchedule(studentId: string) {
  const now = new Date()
  const [slots, trials, asked] = await Promise.all([loadSlots({ studentId }), loadTrialLessons({ studentId }, now), myMoveRequests(studentId, kyivDate(now))])
  if (!slots?.length && !trials.length) return null
  const groupName = (s: { groupId: string | null; target: string }) => (s.groupId ? s.target.replace(/^Group «(.*)»$/, '$1') : null)
  const byId = new Map((slots ?? []).map(s => [s.id, s]))
  const items: StudentScheduleItem[] = [
    ...(await loadOccurrences(slots ?? [], now)).map(o => ({ key: `${o.slotId}-${o.date}`, start: o.start, end: o.end, trial: false, group: groupName(byId.get(o.slotId)!), cancelled: !!o.cancelled, slotId: o.slotId, date: o.date, moveStatus: asked.get(`${o.slotId}:${o.date}`) ?? null })),
    ...trials.map(t => ({ key: `trial-${t.id}`, start: t.start, end: t.end, trial: true, group: null })),
  ].sort((a, b) => a.start.localeCompare(b.start))
  return { weekly: (slots ?? []).map(s => ({ ...s, group: groupName(s) })), items }
}
