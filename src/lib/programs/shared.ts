import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { canShareSchoolPrograms, isSchoolStaff, toRole } from '@/lib/auth/roles'

// School programs shared with Englobal tutors, read-only (114). Service-role
// reads; callers check who is asking. The same rule lives in the DB
// (my_shared_program_ids): a share counts only while the tutor is still the
// school's (isSchoolStaff).

export interface SharedTutor { id: string; name: string }

function personName(p: { full_name?: unknown; email?: unknown; id: unknown }): string {
  return (p.full_name as string | null) || (p.email as string | null) || (p.id as string)
}

/** Who each of these programs is shared with (service role; callers check). Null before 114. */
export async function loadProgramShares(programIds: string[]): Promise<Map<string, SharedTutor[]> | null> {
  const out = new Map<string, SharedTutor[]>(programIds.map(id => [id, []]))
  if (!programIds.length) return out
  const admin = createAdminClient()
  const { data: shares, error } = await admin.from('program_shares').select('program_id, tutor_id').in('program_id', programIds)
  if (error) return null
  const tutorIds = [...new Set((shares ?? []).map(s => s.tutor_id as string))]
  const { data: tutors } = tutorIds.length
    ? await admin.from('profiles').select('id, full_name, email').in('id', tutorIds)
    : { data: [] as { id: string; full_name: string | null; email: string | null }[] }
  const name = new Map((tutors ?? []).map(t => [t.id as string, personName(t)]))
  for (const s of shares ?? []) out.get(s.program_id as string)?.push({ id: s.tutor_id as string, name: name.get(s.tutor_id as string) ?? '' })
  for (const list of out.values()) list.sort((x, y) => x.name.localeCompare(y.name))
  return out
}

/** Englobal tutors a program can be shared with (role tutor, marked). */
export async function loadEnglobalTutors(): Promise<SharedTutor[]> {
  const { data } = await createAdminClient()
    .from('profiles')
    .select('id, full_name, email')
    .eq('role', 'tutor')
    .eq('school_tutor', true)
    .order('full_name', { ascending: true })
  return (data ?? []).map(t => ({ id: t.id as string, name: personName(t) }))
}

/** Ids of the programs shared with this user (none if no longer the school's).
 *  Coordinators / admins also get every other school program — owned by a
 *  coordinator or an admin (owner, 2026-12-28; 157 does the same in the DB). */
export async function sharedProgramIds(userId: string): Promise<string[]> {
  const admin = createAdminClient()
  const { data: me } = await admin.from('profiles').select('role, school_tutor').eq('id', userId).maybeSingle()
  if (!me || !isSchoolStaff(toRole(me.role), me.school_tutor as boolean | null)) return []
  const ids = new Set<string>()
  const { data, error } = await admin.from('program_shares').select('program_id').eq('tutor_id', userId)
  if (!error) for (const r of data ?? []) ids.add(r.program_id as string)
  if (canShareSchoolPrograms(toRole(me.role))) {
    const { data: owners } = await admin.from('profiles').select('id').in('role', ['coordinator', 'admin']).neq('id', userId)
    const ownerIds = (owners ?? []).map(o => o.id as string)
    if (ownerIds.length) {
      const { data: programs } = await admin.from('programs').select('id').in('tutor_id', ownerIds)
      for (const p of programs ?? []) ids.add(p.id as string)
    }
  }
  return [...ids]
}

export interface SharedProgramCard {
  id: string
  title: string
  description: string | null
  lessonCount: number
  /** Who made it (shown to coordinators / admins, who see every school program). */
  ownerName: string
}

export async function loadSharedPrograms(userId: string): Promise<SharedProgramCard[]> {
  const ids = await sharedProgramIds(userId)
  if (!ids.length) return []
  const { data } = await createAdminClient()
    .from('programs')
    .select('id, title, description, tutor_id, program_lessons(lesson_id)')
    .in('id', ids)
    .order('title', { ascending: true })
  const ownerIds = [...new Set((data ?? []).map(p => p.tutor_id as string))]
  const { data: owners } = ownerIds.length
    ? await createAdminClient().from('profiles').select('id, full_name, email').in('id', ownerIds)
    : { data: [] as { id: string; full_name: string | null; email: string | null }[] }
  const ownerName = new Map((owners ?? []).map(o => [o.id as string, personName(o)]))
  return (data ?? []).map(p => ({
    ownerName: ownerName.get(p.tutor_id as string) ?? '',
    id: p.id as string,
    title: p.title as string,
    description: (p.description as string | null) ?? null,
    lessonCount: ((p.program_lessons ?? []) as { lesson_id: string }[]).length,
  }))
}

export interface SharedLesson {
  id: string
  title: string
  activityCount: number
  programTitle: string
}

/** Every lesson of the programs shared with this user, in program order. */
export async function loadSharedLessons(userId: string): Promise<SharedLesson[]> {
  const ids = await sharedProgramIds(userId)
  if (!ids.length) return []
  const { data } = await createAdminClient()
    .from('program_lessons')
    .select('program_id, order_index, programs(title), lessons(id, title, lesson_activities(id))')
    .in('program_id', ids)
    .order('order_index')
  const seen = new Set<string>()
  const out: SharedLesson[] = []
  const rows = (data ?? []) as unknown as {
    program_id: string
    programs: { title: string } | null
    lessons: { id: string; title: string; lesson_activities: { id: string }[] } | null
  }[]
  rows.sort((a, b) => (a.programs?.title ?? '').localeCompare(b.programs?.title ?? ''))
  for (const r of rows) {
    if (!r.lessons || seen.has(r.lessons.id)) continue
    seen.add(r.lessons.id)
    out.push({
      id: r.lessons.id,
      title: r.lessons.title,
      activityCount: (r.lessons.lesson_activities ?? []).length,
      programTitle: r.programs?.title ?? '',
    })
  }
  return out
}

/** May this user run this lesson live because a school program shares it? */
export async function isLessonSharedWith(userId: string, lessonId: string): Promise<boolean> {
  const ids = await sharedProgramIds(userId)
  if (!ids.length) return false
  const { data } = await createAdminClient()
    .from('program_lessons').select('lesson_id').eq('lesson_id', lessonId).in('program_id', ids).limit(1)
  return (data?.length ?? 0) > 0
}

/** Is this program shared with this user (and are they still the school's)? */
export async function isProgramSharedWith(userId: string, programId: string): Promise<boolean> {
  return (await sharedProgramIds(userId)).includes(programId)
}
