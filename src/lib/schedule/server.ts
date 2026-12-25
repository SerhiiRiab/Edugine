import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { isLessonSharedWith, loadSharedLessons } from '@/lib/programs/shared'
import { loadSchoolLessons } from '@/lib/map/school-lessons'
import { isSchoolStaffMember, studentNames } from '@/lib/student-groups/server'
import type { Role } from '@/lib/auth/roles'
import { markMoved, notHeld, pastOccurrences, pausedOn, upcoming, type Occurrence, type Pause, type Slot } from './core'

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
  /** 148: the group's / student's pause (a one-student slot whose student is «Paused» / «Left» counts as paused for good). */
  pause: Pause | null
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
  const soloIds = rows.map(r => r.student_id as string | null).filter((x): x is string => !!x)
  const memberIdsAll = [...new Set([...(members ?? []).map(m => m.student_id as string), ...soloIds])]
  // «Left» and «Paused» students are out of lessons (148).
  const { data: away } = memberIdsAll.length ? await admin.from('profiles').select('id, student_status').in('id', memberIdsAll).in('student_status', ['left', 'paused']) : { data: [] }
  const gone = new Set((away ?? []).map(p => p.id as string))
  const byGroup = new Map<string, string[]>()
  for (const m of members ?? []) {
    if (gone.has(m.student_id as string)) continue
    byGroup.set(m.group_id as string, [...(byGroup.get(m.group_id as string) ?? []), m.student_id as string])
  }
  const gname = new Map((groups ?? []).map(g => [g.id as string, g.name as string]))
  // Pauses (148); none before the migration.
  const soloTargets = [...new Set(soloIds)]
  const or = [groupIds.length ? `group_id.in.(${groupIds.join(',')})` : '', soloTargets.length ? `student_id.in.(${soloTargets.join(',')})` : ''].filter(Boolean).join(',')
  const { data: pauseRows } = or ? await admin.from('schedule_pauses').select('group_id, student_id, paused_from, paused_until').or(or) : { data: [] }
  const pauseOf = new Map<string, Pause>((pauseRows ?? []).map(p => [(p.group_id ?? p.student_id) as string, { from: p.paused_from as string, until: (p.paused_until as string | null) ?? null }]))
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
      memberIds: groupId ? (byGroup.get(groupId) ?? []) : studentId && !gone.has(studentId) ? [studentId] : [],
      pause: groupId ? pauseOf.get(groupId) ?? null : studentId && gone.has(studentId) ? { from: '0000-01-01', until: null } : studentId ? pauseOf.get(studentId) ?? null : null,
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

/** The lessons of these slots for the coming days, dates marked «Перенесено» flagged (146 `cancelled`). */
export async function loadOccurrences(slots: Slot[], now = new Date(), days = 14): Promise<Occurrence[]> {
  const real = slots.filter(s => /^[0-9a-f-]{36}$/i.test(s.id))
  const pauses = new Map(real.map(s => [s.id, (s as Partial<SlotView>).pause ?? null]))
  const occ = upcoming(real, now, days).filter(o => !pausedOn(o.date, pauses.get(o.slotId)))
  if (!occ.length) return occ
  const { data, error } = await createAdminClient()
    .from('schedule_lessons')
    .select('slot_id, occurs_on')
    .in('slot_id', [...new Set(occ.map(o => o.slotId))])
    .in('occurs_on', [...new Set(occ.map(o => o.date))])
    .eq('cancelled', true)
  if (error || !data?.length) return occ
  return markMoved(occ, new Set(data.map(r => `${r.slot_id}:${r.occurs_on}`)))
}

/** Lessons of the last 7 days that didn't take place (no member had a live result in their time), not marked «Перенесено». */
export async function loadNotHeld(slots: SlotView[], now = new Date()): Promise<Occurrence[]> {
  const real = slots.filter(s => /^[0-9a-f-]{36}$/i.test(s.id))
  const pauses = new Map(real.map(s => [s.id, s.pause]))
  const past = pastOccurrences(real, now, 7).filter(o => !pausedOn(o.date, pauses.get(o.slotId)))
  if (!past.length) return []
  const admin = createAdminClient()
  const members = [...new Set(real.flatMap(s => s.memberIds))]
  const [{ data: moved }, { data: results }] = await Promise.all([
    admin.from('schedule_lessons').select('slot_id, occurs_on').in('slot_id', [...new Set(past.map(o => o.slotId))]).in('occurs_on', [...new Set(past.map(o => o.date))]).eq('cancelled', true),
    members.length
      ? admin.from('live_lesson_results').select('student_id, session_started_at, recorded_at').in('student_id', members).gte('recorded_at', new Date(now.getTime() - 9 * 86400000).toISOString()).limit(10000)
      : Promise.resolve({ data: [] as { student_id: string; session_started_at: string | null; recorded_at: string }[] }),
  ])
  const marked = markMoved(past, new Set((moved ?? []).map(r => `${r.slot_id}:${r.occurs_on}`)))
  return notHeld(
    marked,
    new Map(real.map(s => [s.id, s.memberIds])),
    (results ?? []).map(r => ({ studentId: r.student_id as string, at: ((r.session_started_at ?? r.recorded_at) as string) })),
  ).sort((a, b) => b.start.localeCompare(a.start))
}
