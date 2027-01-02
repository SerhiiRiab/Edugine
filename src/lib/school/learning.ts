import { createAdminClient } from '@/lib/supabase/admin'
import { loadAllGroups } from '@/lib/student-groups/server'

// How each student learns (owner, 2027-01-02): their groups and their own
// (one-to-one) timetable slots. Used by «Студенти» and «Воронка».

export interface LearningGroup { id: string; name: string; tutorId: string | null }
export interface Learning {
  groupsOf: Map<string, LearningGroup[]>
  /** Students with slots of their own → the teachers of those slots. */
  ownOf: Map<string, (string | null)[]>
}

export async function loadLearning(): Promise<Learning> {
  const admin = createAdminClient()
  const [groups, { data: slots }] = await Promise.all([
    loadAllGroups(),
    admin.from('schedule_slots').select('student_id, tutor_id').not('student_id', 'is', null).limit(5000),
  ])
  const groupsOf = new Map<string, LearningGroup[]>()
  for (const g of groups) for (const m of g.members) {
    const list = groupsOf.get(m.id) ?? []
    list.push({ id: g.id, name: g.name, tutorId: g.tutorId })
    groupsOf.set(m.id, list)
  }
  const ownOf = new Map<string, (string | null)[]>()
  for (const s of slots ?? []) {
    const id = s.student_id as string
    ownOf.set(id, [...(ownOf.get(id) ?? []), (s.tutor_id as string | null) ?? null])
  }
  return { groupsOf, ownOf }
}
