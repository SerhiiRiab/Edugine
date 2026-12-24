import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { CLUSTER_SKILLS } from '@/lib/map/next-steps'
import { resultStage, sortResults, type ResultStage } from './result-core'

// Stage 4 (135): packages, the result after the trial lesson, the school's
// list. Service role; callers check who is asking. Before 135 → null / [].

export interface SchoolPackage {
  id: string
  name: string
  lessons: number | null
  price: string | null
  description: string | null
  active: boolean
  position: number
}

const PKG_COLS = 'id, name, lessons, price, description, active, position'
const toPkg = (p: Record<string, unknown>): SchoolPackage => ({
  id: p.id as string,
  name: p.name as string,
  lessons: (p.lessons as number | null) ?? null,
  price: (p.price as string | null) ?? null,
  description: (p.description as string | null) ?? null,
  active: !!p.active,
  position: (p.position as number) ?? 0,
})

/** null before 135. */
export async function loadPackages(activeOnly = false): Promise<SchoolPackage[] | null> {
  let q = createAdminClient().from('school_packages').select(PKG_COLS).order('position').order('name')
  if (activeOnly) q = q.eq('active', true)
  const { data, error } = await q
  if (error) return null
  return (data ?? []).map(toPkg)
}

/** Programs owned by coordinators / admins (the school's), for the picker. */
export async function loadSchoolProgramOptions(): Promise<{ id: string; title: string; lessonCount: number }[]> {
  const admin = createAdminClient()
  const { data: owners } = await admin.from('profiles').select('id').in('role', ['coordinator', 'admin'])
  const ids = (owners ?? []).map(o => o.id as string)
  if (!ids.length) return []
  const { data } = await admin.from('programs').select('id, title, program_lessons(lesson_id)').in('tutor_id', ids).order('title')
  return (data ?? []).map(p => ({ id: p.id as string, title: p.title as string, lessonCount: ((p.program_lessons ?? []) as unknown[]).length }))
}

export async function isSchoolProgram(programId: string): Promise<boolean> {
  const admin = createAdminClient()
  const { data } = await admin.from('programs').select('tutor_id').eq('id', programId).maybeSingle()
  if (!data) return false
  const { data: owner } = await admin.from('profiles').select('role').eq('id', data.tutor_id).maybeSingle()
  return owner?.role === 'coordinator' || owner?.role === 'admin'
}

type ResultRow = {
  id: string
  student_id: string
  created_by: string | null
  level: string | null
  gaps: string[]
  program_id: string | null
  package_id: string | null
  sent_at: string
  first_viewed_at: string | null
  last_viewed_at: string | null
  views: number
  response: string | null
  responded_at: string | null
  handled_at: string | null
}
const RESULT_COLS = 'id, student_id, created_by, level, gaps, program_id, package_id, sent_at, first_viewed_at, last_viewed_at, views, response, responded_at, handled_at'

/** The student's latest result row. undefined before 135, null = none yet. */
export async function latestResultRow(studentId: string): Promise<ResultRow | null | undefined> {
  const { data, error } = await createAdminClient()
    .from('trial_results')
    .select(RESULT_COLS)
    .eq('student_id', studentId)
    .order('sent_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) return undefined
  return (data as ResultRow | null) ?? null
}

export interface StudentResultView {
  id: string
  level: string | null
  gaps: { code: string; name: string; skill: string }[]
  program: { title: string; description: string | null; lessonCount: number } | null
  pkg: SchoolPackage | null
  response: 'enroll' | 'call' | null
  sentAt: string
}

/** What the student sees on /student/result. */
export async function loadStudentResult(studentId: string): Promise<StudentResultView | null> {
  const row = await latestResultRow(studentId)
  if (!row) return null
  const admin = createAdminClient()
  const [clusters, program, pkg] = await Promise.all([
    row.gaps.length ? admin.from('map_clusters').select('code, name').in('code', row.gaps) : Promise.resolve({ data: [] }),
    row.program_id ? admin.from('programs').select('title, description, program_lessons(lesson_id)').eq('id', row.program_id).maybeSingle() : Promise.resolve({ data: null }),
    row.package_id ? admin.from('school_packages').select(PKG_COLS).eq('id', row.package_id).maybeSingle() : Promise.resolve({ data: null }),
  ])
  const name = new Map(((clusters.data ?? []) as { code: string; name: string }[]).map(c => [c.code, c.name]))
  const p = program.data as { title: string; description: string | null; program_lessons: unknown[] } | null
  return {
    id: row.id,
    level: row.level,
    gaps: row.gaps.map(code => ({ code, name: name.get(code) ?? code, skill: CLUSTER_SKILLS[code] ?? '' })),
    program: p ? { title: p.title, description: p.description, lessonCount: (p.program_lessons ?? []).length } : null,
    pkg: pkg.data ? toPkg(pkg.data as Record<string, unknown>) : null,
    response: row.response === 'enroll' || row.response === 'call' ? row.response : null,
    sentAt: row.sent_at,
  }
}

/** The student opened the page: count it (first / last view). */
export async function markResultViewed(resultId: string, views: number, firstViewedAt: string | null): Promise<void> {
  const now = new Date().toISOString()
  const { error } = await createAdminClient()
    .from('trial_results')
    .update({ views: views + 1, last_viewed_at: now, first_viewed_at: firstViewedAt ?? now })
    .eq('id', resultId)
  if (error) console.error('[markResultViewed]', error.message)
}

export interface SchoolResultRow {
  id: string
  studentId: string
  studentName: string
  email: string | null
  by: string | null
  level: string | null
  stage: ResultStage
  sentAt: string
  firstViewedAt: string | null
  views: number
  respondedAt: string | null
  contact: string | null
}

/** Latest result per student, answers waiting first. null before 135. */
export async function loadSchoolResults(): Promise<SchoolResultRow[] | null> {
  const admin = createAdminClient()
  const { data, error } = await admin.from('trial_results').select(RESULT_COLS).order('sent_at', { ascending: false }).limit(500)
  if (error) return null
  const latest = new Map<string, ResultRow>()
  for (const r of (data ?? []) as ResultRow[]) if (!latest.has(r.student_id)) latest.set(r.student_id, r)
  const rows = [...latest.values()]
  if (!rows.length) return []
  const people = [...new Set(rows.flatMap(r => [r.student_id, r.created_by]).filter((x): x is string => !!x))]
  const [{ data: profiles }, { data: trials }] = await Promise.all([
    admin.from('profiles').select('id, full_name, email').in('id', people),
    admin.from('trial_requests').select('student_id, contact_method, contact, created_at').in('student_id', rows.map(r => r.student_id)).order('created_at', { ascending: false }),
  ])
  const byId = new Map((profiles ?? []).map(p => [p.id as string, p]))
  const contact = new Map<string, string>()
  for (const t of trials ?? []) if (!contact.has(t.student_id as string) && t.contact) contact.set(t.student_id as string, `${t.contact_method}: ${t.contact}`)
  return sortResults(rows.map(r => {
    const p = byId.get(r.student_id)
    const b = r.created_by ? byId.get(r.created_by) : null
    return {
      id: r.id,
      studentId: r.student_id,
      studentName: (p?.full_name as string | null) || (p?.email as string | null) || 'Student',
      email: (p?.email as string | null) ?? null,
      by: b ? ((b.full_name as string | null) || (b.email as string | null)) : null,
      level: r.level,
      stage: resultStage(r),
      sentAt: r.sent_at,
      firstViewedAt: r.first_viewed_at,
      views: r.views,
      respondedAt: r.responded_at,
      contact: contact.get(r.student_id) ?? null,
    }
  }))
}
