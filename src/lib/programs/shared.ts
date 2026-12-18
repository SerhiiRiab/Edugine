import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSchoolStaff, toRole } from '@/lib/auth/roles'

// School programs shared with Englobal tutors, read-only (114). Service-role
// reads; callers check who is asking. The same rule lives in the DB
// (my_shared_program_ids): a share counts only while the tutor is still the
// school's (isSchoolStaff).

export interface SharedTutor { id: string; name: string }

export interface SchoolProgram {
  id: string
  title: string
  ownerName: string
  lessonCount: number
  sharedWith: SharedTutor[]
}

function personName(p: { full_name?: unknown; email?: unknown; id: unknown }): string {
  return (p.full_name as string | null) || (p.email as string | null) || (p.id as string)
}

/** Programs owned by coordinators / admins — the ones the school can share. */
export async function loadSchoolPrograms(): Promise<SchoolProgram[] | null> {
  const admin = createAdminClient()
  const { data: owners } = await admin.from('profiles').select('id, full_name, email').in('role', ['coordinator', 'admin'])
  const ownerName = new Map((owners ?? []).map(o => [o.id as string, personName(o)]))
  if (ownerName.size === 0) return []
  const { data: programs } = await admin
    .from('programs')
    .select('id, title, tutor_id, program_lessons(lesson_id)')
    .in('tutor_id', [...ownerName.keys()])
    .order('title', { ascending: true })
  const ids = (programs ?? []).map(p => p.id as string)
  const { data: shares, error } = ids.length
    ? await admin.from('program_shares').select('program_id, tutor_id').in('program_id', ids)
    : { data: [] as { program_id: string; tutor_id: string }[], error: null }
  if (error) return null // before 114
  const tutorIds = [...new Set((shares ?? []).map(s => s.tutor_id as string))]
  const { data: tutors } = tutorIds.length
    ? await admin.from('profiles').select('id, full_name, email').in('id', tutorIds)
    : { data: [] as { id: string; full_name: string | null; email: string | null }[] }
  const tutorName = new Map((tutors ?? []).map(t => [t.id as string, personName(t)]))
  return (programs ?? []).map(p => ({
    id: p.id as string,
    title: p.title as string,
    ownerName: ownerName.get(p.tutor_id as string) ?? '',
    lessonCount: ((p.program_lessons ?? []) as { lesson_id: string }[]).length,
    sharedWith: (shares ?? [])
      .filter(s => s.program_id === p.id)
      .map(s => ({ id: s.tutor_id as string, name: tutorName.get(s.tutor_id as string) ?? '' }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  }))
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

async function stillSchoolStaff(userId: string): Promise<boolean> {
  const { data } = await createAdminClient().from('profiles').select('role, school_tutor').eq('id', userId).maybeSingle()
  return !!data && isSchoolStaff(toRole(data.role), data.school_tutor as boolean | null)
}

/** Ids of the programs shared with this user (none if no longer the school's). */
export async function sharedProgramIds(userId: string): Promise<string[]> {
  const { data, error } = await createAdminClient().from('program_shares').select('program_id').eq('tutor_id', userId)
  if (error || !data?.length) return []
  if (!(await stillSchoolStaff(userId))) return []
  return data.map(r => r.program_id as string)
}

export interface SharedProgramCard {
  id: string
  title: string
  description: string | null
  lessonCount: number
}

export async function loadSharedPrograms(userId: string): Promise<SharedProgramCard[]> {
  const ids = await sharedProgramIds(userId)
  if (!ids.length) return []
  const { data } = await createAdminClient()
    .from('programs')
    .select('id, title, description, program_lessons(lesson_id)')
    .in('id', ids)
    .order('title', { ascending: true })
  return (data ?? []).map(p => ({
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
