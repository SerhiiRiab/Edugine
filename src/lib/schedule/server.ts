import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { isLessonSharedWith, loadSharedLessons } from '@/lib/programs/shared'
import { loadSchoolLessons } from '@/lib/map/school-lessons'
import { isSchoolStaffMember, studentNames } from '@/lib/student-groups/server'
import type { Role } from '@/lib/auth/roles'
import { addDays, applyChanges, kyivDate, upcoming, type DateChange, type Occurrence, type Slot } from './core'

// Weekly timetable (146). Service role; callers check who is asking.

export interface SlotView extends Slot {
  groupId: string | null
  studentId: string | null
  tutorId: string | null
  /** «Group B1 evening» or the student's name. */
  target: string
  tutorName: string | null
  /** Students it reaches now (the group's current members, or the student). */
  memberIds: string[]
}

const COLS = 'id, group_id, student_id, tutor_id, weekday, start_time, end_time, starts_on, ends_on'

/** null before 146. */
export async function loadSlots(filter: { tutorId?: string; studentId?: string; all?: boolean }): Promise<SlotView[] | null> {
  const admin = createAdminClient()
  let rows: Record<string, unknown>[] = []
  if (filter.studentId) {
    const { data: groups } = await admin.from('student_group_members').select('group_id').eq('student_id', filter.studentId)
    const gids = (groups ?? []).map(g => g.group_id as string)
    const or = gids.length ? `student_id.eq.${filter.studentId},group_id.in.(${gids.join(',')})` : `student_id.eq.${filter.studentId}`
    const { data, error } = await admin.from('schedule_slots').select(COLS).or(or)
    if (error) return null
    rows = data ?? []
  } else {
    let q = admin.from('schedule_slots').select(COLS)
    if (filter.tutorId) q = q.eq('tutor_id', filter.tutorId)
    const { data, error } = await q.order('weekday').order('start_time').limit(2000)
    if (error) return null
    rows = data ?? []
  }
  if (!rows.length) return []
  const groupIds = [...new Set(rows.map(r => r.group_id as string | null).filter((x): x is string => !!x))]
  const [{ data: groups }, { data: members }] = await Promise.all([
    groupIds.length ? admin.from('student_groups').select('id, name').in('id', groupIds) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    groupIds.length ? admin.from('student_group_members').select('group_id, student_id').in('group_id', groupIds) : Promise.resolve({ data: [] as { group_id: string; student_id: string }[] }),
  ])
  const memberIdsAll = [...new Set((members ?? []).map(m => m.student_id as string))]
  const { data: left } = memberIdsAll.length ? await admin.from('profiles').select('id').in('id', memberIdsAll).eq('student_status', 'left') : { data: [] }
  const gone = new Set((left ?? []).map(p => p.id as string))
  const byGroup = new Map<string, string[]>()
  for (const m of members ?? []) {
    if (gone.has(m.student_id as string)) continue
    byGroup.set(m.group_id as string, [...(byGroup.get(m.group_id as string) ?? []), m.student_id as string])
  }
  const gname = new Map((groups ?? []).map(g => [g.id as string, g.name as string]))
  const people = await studentNames([...new Set(rows.flatMap(r => [r.student_id as string | null, r.tutor_id as string | null]).filter((x): x is string => !!x))])
  return rows.map(r => {
    const groupId = (r.group_id as string | null) ?? null
    const studentId = (r.student_id as string | null) ?? null
    const tutorId = (r.tutor_id as string | null) ?? null
    return {
      id: r.id as string,
      weekday: r.weekday as number,
      startTime: String(r.start_time).slice(0, 5),
      endTime: String(r.end_time).slice(0, 5),
      startsOn: (r.starts_on as string | null) ?? null,
      endsOn: (r.ends_on as string | null) ?? null,
      groupId, studentId, tutorId,
      target: groupId ? `Group «${gname.get(groupId) ?? '—'}»` : (people.get(studentId ?? '')?.name ?? 'Student'),
      tutorName: tutorId ? (people.get(tutorId)?.name ?? null) : null,
      memberIds: groupId ? (byGroup.get(groupId) ?? []) : studentId ? [studentId] : [],
    }
  })
}

export async function loadSlot(id: string): Promise<SlotView | null> {
  const all = await loadSlots({ all: true })
  return all?.find(s => s.id === id) ?? null
}

export interface LessonOption { id: string; title: string; group: string }
type Me = { role: Role; user: { id: string } }

/** Lessons a teacher can start from the timetable: their own, shared school
 *  programs, and — school staff — every school lesson. No tests, no homework. */
export async function scheduleLessonOptions(me: Me): Promise<LessonOption[]> {
  const admin = createAdminClient()
  const staff = await isSchoolStaffMember(me.user.id)
  const [own, shared, school] = await Promise.all([
    admin.from('lessons').select('id, title').eq('owner_id', me.user.id).eq('self_serve', false).is('homework_for', null).order('title'),
    loadSharedLessons(me.user.id),
    staff ? loadSchoolLessons<{ id: string; title: string }>(admin, 'id, title') : Promise.resolve([] as { id: string; title: string }[]),
  ])
  const out: LessonOption[] = []
  const seen = new Set<string>()
  const add = (id: string, title: string, group: string) => { if (!seen.has(id)) { seen.add(id); out.push({ id, title, group }) } }
  for (const l of own.data ?? []) add(l.id as string, l.title as string, 'My lessons')
  for (const l of shared) add(l.id, l.title, l.programTitle || 'Shared by the school')
  for (const l of [...(school ?? [])].sort((a, b) => a.title.localeCompare(b.title))) add(l.id, l.title, 'School lessons')
  return out
}

/** May this teacher start this lesson from the timetable? (same rule) */
export async function mayStartLesson(me: Me, lessonId: string): Promise<boolean> {
  const admin = createAdminClient()
  const { data } = await admin.from('lessons').select('owner_id, self_serve, is_copy, homework_for').eq('id', lessonId).maybeSingle()
  if (!data || data.self_serve) return false
  if (data.owner_id === me.user.id) return true
  if (await isLessonSharedWith(me.user.id, lessonId)) return true
  if (data.is_copy || data.homework_for) return false
  return (await isSchoolStaffMember(me.user.id)) && (await isSchoolStaffMember(data.owner_id as string))
}

/**
 * The lessons of these slots for the coming days with cancellations and
 * moves applied (148). Before 148 (no move columns) only plain lessons.
 */
export async function loadOccurrences(slots: Slot[], now = new Date(), days = 14): Promise<Occurrence[]> {
  const real = slots.filter(s => /^[0-9a-f-]{36}$/i.test(s.id))
  const occ = upcoming(real, now, days)
  if (!real.length) return occ
  const { data, error } = await createAdminClient()
    .from('schedule_lessons')
    .select('slot_id, occurs_on, cancelled, moved_on, moved_start, moved_end, reason')
    .in('slot_id', real.map(s => s.id))
    .gte('occurs_on', addDays(kyivDate(now), -60))
    .or('cancelled.eq.true,moved_on.not.is.null')
  if (error || !data?.length) return occ
  const changes: DateChange[] = data.map(r => ({
    slotId: r.slot_id as string, date: r.occurs_on as string, cancelled: !!r.cancelled,
    movedOn: (r.moved_on as string | null) ?? null,
    movedStart: r.moved_start ? String(r.moved_start).slice(0, 5) : null,
    movedEnd: r.moved_end ? String(r.moved_end).slice(0, 5) : null,
    reason: (r.reason as string | null) ?? null,
  }))
  return applyChanges(real, occ, changes, now, days)
}
