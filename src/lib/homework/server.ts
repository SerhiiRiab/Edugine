import 'server-only'
import { matchTarget } from '@/lib/mechanics/listen-match/core'
import { createAdminClient } from '@/lib/supabase/admin'
import { isLessonSharedWith, loadSharedLessons } from '@/lib/programs/shared'
import { loadSchoolLessons } from '@/lib/map/school-lessons'
import { isSchoolStaffMember, studentNames } from '@/lib/student-groups/server'
import { matchToken } from '@/lib/self-test/match-token'
import type { ItemAnswer } from '@/lib/self-test/grading'
import type { Role } from '@/lib/auth/roles'
import { correctText, countsForScore, itemCountsForScore, givenText, homeworkState, promptText, scorePercent, type HomeworkState } from './core'

// Homework (137). Service role; callers check who is asking.

type Admin = ReturnType<typeof createAdminClient>
type Me = { role: Role; user: { id: string } }

export interface LessonOption { id: string; title: string; group: string }

/** Lessons this person may assign: their own, lessons of programs shared
 *  with them, and for coordinators / admins every school lesson. No tests. */
export async function homeworkLessonOptions(me: Me): Promise<LessonOption[]> {
  const admin = createAdminClient()
  const [own, shared, school] = await Promise.all([
    admin.from('lessons').select('id, title').eq('owner_id', me.user.id).eq('self_serve', false).order('title'),
    loadSharedLessons(me.user.id),
    me.role === 'coordinator' || me.role === 'admin'
      ? loadSchoolLessons<{ id: string; title: string }>(admin, 'id, title')
      : Promise.resolve([] as { id: string; title: string }[]),
  ])
  const out: LessonOption[] = []
  const seen = new Set<string>()
  const add = (id: string, title: string, group: string) => { if (!seen.has(id)) { seen.add(id); out.push({ id, title, group }) } }
  for (const l of own.data ?? []) add(l.id as string, l.title as string, 'My lessons')
  for (const l of shared) add(l.id, l.title, l.programTitle || 'Shared by the school')
  for (const l of [...(school ?? [])].sort((a, b) => a.title.localeCompare(b.title))) add(l.id, l.title, 'School lessons')
  return out
}

/** May this person assign this lesson? (same rule as the options) */
export async function mayAssignLesson(me: Me, lessonId: string): Promise<boolean> {
  const admin = createAdminClient()
  const { data } = await admin.from('lessons').select('owner_id, self_serve, is_copy').eq('id', lessonId).maybeSingle()
  if (!data || data.self_serve) return false
  if (data.owner_id === me.user.id) return true
  if (await isLessonSharedWith(me.user.id, lessonId)) return true
  if ((me.role === 'coordinator' || me.role === 'admin') && !data.is_copy) return isSchoolStaffMember(data.owner_id as string)
  return false
}

export interface HomeworkRow {
  id: string
  lessonId: string
  lessonTitle: string
  createdBy: string | null
  studentId: string | null
  groupId: string | null
  note: string | null
  dueAt: string | null
  createdAt: string
}

const HW_COLS = 'id, lesson_id, created_by, student_id, group_id, note, due_at, created_at, lessons(title)'

function toRow(r: Record<string, unknown>): HomeworkRow {
  return {
    id: r.id as string,
    lessonId: r.lesson_id as string,
    lessonTitle: ((r.lessons as { title?: string } | null)?.title) ?? 'Lesson',
    createdBy: (r.created_by as string | null) ?? null,
    studentId: (r.student_id as string | null) ?? null,
    groupId: (r.group_id as string | null) ?? null,
    note: (r.note as string | null) ?? null,
    dueAt: (r.due_at as string | null) ?? null,
    createdAt: r.created_at as string,
  }
}

export async function loadHomework(id: string): Promise<(HomeworkRow & { cancelled: boolean }) | null> {
  const { data } = await createAdminClient().from('homework').select(`${HW_COLS}, cancelled_at`).eq('id', id).maybeSingle()
  return data ? { ...toRow(data), cancelled: !!data.cancelled_at } : null
}

/** Does this homework reach this student (directly or through a group they are in now)? */
export async function homeworkReaches(hw: { studentId: string | null; groupId: string | null }, studentId: string): Promise<boolean> {
  if (hw.studentId) return hw.studentId === studentId
  if (!hw.groupId) return false
  const { data } = await createAdminClient().from('student_group_members').select('student_id').eq('group_id', hw.groupId).eq('student_id', studentId).maybeSingle()
  return !!data
}

/** Scorable item count per lesson (the score's denominator). */
async function lessonTotals(admin: Admin, lessonIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  if (!lessonIds.length) return out
  const { data } = await admin.from('lesson_activities').select('lesson_id, mechanic_id, content_sets(content_items(id, data))').in('lesson_id', lessonIds)
  for (const a of (data ?? []) as unknown as { lesson_id: string; mechanic_id: string; content_sets: { content_items: { id: string; data: Record<string, unknown> }[] } | null }[]) {
    const n = (a.content_sets?.content_items ?? []).filter(i => itemCountsForScore(a.mechanic_id, i.data)).length
    if (n) out.set(a.lesson_id, (out.get(a.lesson_id) ?? 0) + n)
  }
  return out
}

export interface StudentProgress {
  studentId: string
  name: string
  state: HomeworkState
  score: number | null
  correct: number
  total: number
  finishedAt: string | null
}

/** Sessions of these homeworks → state and score per (homework, student). */
async function progressFor(admin: Admin, rows: HomeworkRow[]): Promise<Map<string, Omit<StudentProgress, 'name'>>> {
  const out = new Map<string, Omit<StudentProgress, 'name'>>()
  if (!rows.length) return out
  const { data: sessions } = await admin.from('sessions').select('id, homework_id, student_id, status, finished_at').in('homework_id', rows.map(r => r.id))
  const list = (sessions ?? []) as { id: string; homework_id: string; student_id: string; status: string; finished_at: string | null }[]
  const totals = await lessonTotals(admin, [...new Set(rows.map(r => r.lessonId))])
  const lessonOf = new Map(rows.map(r => [r.id, r.lessonId]))
  const correctBy = new Map<string, number>()
  if (list.length) {
    const { data: resp } = await admin.from('item_responses').select('session_id, auto_correct').in('session_id', list.map(s => s.id)).eq('auto_correct', true).limit(20000)
    for (const r of resp ?? []) correctBy.set(r.session_id as string, (correctBy.get(r.session_id as string) ?? 0) + 1)
  }
  for (const s of list) {
    const total = totals.get(lessonOf.get(s.homework_id) ?? '') ?? 0
    const correct = correctBy.get(s.id) ?? 0
    const state = homeworkState(s)
    out.set(`${s.homework_id}:${s.student_id}`, {
      studentId: s.student_id, state, correct, total,
      score: state === 'done' ? scorePercent(correct, total) : null,
      finishedAt: s.finished_at,
    })
  }
  return out
}

/** Current members of groups, without students who left (as tutors see them). */
async function groupMembers(admin: Admin, groupIds: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>()
  if (!groupIds.length) return out
  const { data } = await admin.from('student_group_members').select('group_id, student_id').in('group_id', groupIds)
  const ids = [...new Set((data ?? []).map(m => m.student_id as string))]
  const { data: left } = ids.length ? await admin.from('profiles').select('id').in('id', ids).eq('student_status', 'left') : { data: [] }
  const gone = new Set((left ?? []).map(p => p.id as string))
  for (const m of data ?? []) {
    if (gone.has(m.student_id as string)) continue
    out.set(m.group_id as string, [...(out.get(m.group_id as string) ?? []), m.student_id as string])
  }
  return out
}

export interface StaffHomework extends HomeworkRow {
  target: string
  by: string
  students: StudentProgress[]
}

/** Staff list: homework set by me (coordinators / admins: everyone's), or for one student. null before 137. */
export async function loadStaffHomework(opts: { createdBy?: string; studentId?: string }): Promise<StaffHomework[] | null> {
  const admin = createAdminClient()
  let rows: HomeworkRow[] = []
  if (opts.studentId) {
    const { data: groups } = await admin.from('student_group_members').select('group_id').eq('student_id', opts.studentId)
    const gids = (groups ?? []).map(g => g.group_id as string)
    const filter = gids.length ? `student_id.eq.${opts.studentId},group_id.in.(${gids.join(',')})` : `student_id.eq.${opts.studentId}`
    const { data, error } = await admin.from('homework').select(HW_COLS).is('cancelled_at', null).or(filter).order('created_at', { ascending: false }).limit(100)
    if (error) return null
    rows = (data ?? []).map(toRow)
  } else {
    let q = admin.from('homework').select(HW_COLS).is('cancelled_at', null).order('created_at', { ascending: false }).limit(200)
    if (opts.createdBy) q = q.eq('created_by', opts.createdBy)
    const { data, error } = await q
    if (error) return null
    rows = (data ?? []).map(toRow)
  }
  if (!rows.length) return []
  const members = await groupMembers(admin, [...new Set(rows.map(r => r.groupId).filter((x): x is string => !!x))])
  const { data: groupNames } = await admin.from('student_groups').select('id, name').in('id', [...members.keys(), ...rows.map(r => r.groupId).filter((x): x is string => !!x)])
  const gname = new Map((groupNames ?? []).map(g => [g.id as string, g.name as string]))
  const studentIds = new Set<string>()
  for (const r of rows) {
    if (r.studentId) studentIds.add(r.studentId)
    for (const id of members.get(r.groupId ?? '') ?? []) studentIds.add(id)
  }
  const people = await studentNames([...studentIds, ...rows.map(r => r.createdBy).filter((x): x is string => !!x)])
  const progress = await progressFor(admin, rows)
  return rows.map(r => {
    const ids = r.studentId ? [r.studentId] : (members.get(r.groupId ?? '') ?? [])
    const shown = opts.studentId ? ids.filter(id => id === opts.studentId) : ids
    return {
      ...r,
      target: r.studentId ? (people.get(r.studentId)?.name ?? 'Student') : `Group «${gname.get(r.groupId ?? '') ?? '—'}»`,
      by: r.createdBy ? (people.get(r.createdBy)?.name ?? '—') : '—',
      students: shown.map(id => ({
        name: people.get(id)?.name ?? 'Student',
        ...(progress.get(`${r.id}:${id}`) ?? { studentId: id, state: 'new' as const, score: null, correct: 0, total: 0, finishedAt: null }),
      })).sort((a, b) => a.name.localeCompare(b.name)),
    }
  })
}

export interface MyHomework extends HomeworkRow {
  state: HomeworkState
  score: number | null
}

/** The student's homework (own + their groups'), open first. null before 137. */
export async function loadMyHomework(studentId: string): Promise<MyHomework[] | null> {
  const list = await loadStaffHomework({ studentId })
  if (list === null) return null
  return list.map(h => {
    const p = h.students[0]
    return { ...h, state: p?.state ?? 'new', score: p?.score ?? null }
  })
}

export interface ReviewItem { prompt: string; given: string; correct: string; ok: boolean | null }
export interface ReviewActivity { title: string; items: ReviewItem[] }

/** The finished homework, item by item (student after finishing, staff). */
export async function loadHomeworkReview(homeworkId: string, studentId: string): Promise<{ state: HomeworkState; correct: number; total: number; activities: ReviewActivity[] } | null> {
  const admin = createAdminClient()
  const { data: session } = await admin.from('sessions').select('id, status, lesson_id').eq('homework_id', homeworkId).eq('student_id', studentId).maybeSingle()
  if (!session) return { state: 'new', correct: 0, total: 0, activities: [] }
  const state = homeworkState(session)
  const [{ data: acts }, { data: resp }] = await Promise.all([
    admin.from('lesson_activities').select('mechanic_id, position, content_sets(title, content_items(id, position, data))').eq('lesson_id', session.lesson_id).order('position'),
    admin.from('item_responses').select('item_id, answer_raw, auto_correct').eq('session_id', session.id),
  ])
  const byItem = new Map((resp ?? []).map(r => [r.item_id as string, r]))
  let correct = 0
  let total = 0
  const activities: ReviewActivity[] = []
  type A = { mechanic_id: string; position: number; content_sets: { title: string | null; content_items: { id: string; position: number; data: Record<string, unknown> }[] } | null }
  for (const a of (acts ?? []) as unknown as A[]) {
    if (!countsForScore(a.mechanic_id)) continue
    const items = [...(a.content_sets?.content_items ?? [])].filter(i => itemCountsForScore(a.mechanic_id, i.data)).sort((x, y) => x.position - y.position)
    // Speed Match: the chosen meaning is an opaque token → map it back.
    const meaningOf = new Map(a.mechanic_id === 'speed_match' || a.mechanic_id === 'listen_match'
      ? items.map(i => [matchToken(session.id as string, i.id), a.mechanic_id === 'listen_match' ? matchTarget(i.data) : String(i.data.back ?? '')])
      : [])
    const out: ReviewItem[] = items.map(i => {
      const r = byItem.get(i.id)
      const answer = (r?.answer_raw ?? null) as ItemAnswer | null
      const ok = (r?.auto_correct ?? null) as boolean | null
      total++
      if (ok === true) correct++
      const chosen = (answer?.mechanic === 'speed_match' || answer?.mechanic === 'listen_match') && answer.choice ? meaningOf.get(answer.choice) ?? null : null
      return { prompt: promptText(a.mechanic_id, i.data), given: r ? givenText(answer, i.data, chosen) : '—', correct: correctText(a.mechanic_id, i.data), ok }
    })
    activities.push({ title: a.content_sets?.title || `Вправа ${a.position + 1}`, items: out })
  }
  return { state, correct, total, activities }
}
