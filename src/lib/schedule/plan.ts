import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadSchoolLessons } from '@/lib/map/school-lessons'
import { doneLessons, lastLesson, lessonsForTopic, programOrder, programStep, weakTopics, type ProgramStep, type ResultHit } from './plan-core'
import type { SlotView } from './server'
import type { Occurrence } from './core'

// Schedule stage 2 (147): what to teach at a timetable lesson — the lesson
// the coordinator planned for that date, the program's next lesson, the
// students' wishes and the group's weak topics on the map. Service role.

export interface Suggestion { id: string; title: string; why: string }
/** What the teacher sees about a suggested lesson: cover, level, module of the program, the map skills it trains (names, never codes). */
export interface LessonInfo { cover: string | null; level: string | null; module: string | null; skills: string[] }
export interface TargetPlan {
  program: { id: string; title: string; step: ProgramStep; nextTitle: string | null; lastSkippedId: string | null } | null
  wishes: Suggestion[]
  map: Suggestion[]
  /** The latest lesson that happened with them; `sessionId` set only when the viewer hosted it (history link). */
  previous: { title: string; at: string; sessionId: string | null } | null
}

export const targetKey = (s: Pick<SlotView, 'groupId' | 'studentId'>) => s.groupId ?? s.studentId ?? ''
export const occKey = (slotId: string, date: string) => `${slotId}:${date}`

export async function loadPlans(slots: SlotView[], occ: Occurrence[], opts: { suggestions?: boolean; viewerId?: string } = {}): Promise<{ plans: Map<string, TargetPlan>; planned: Map<string, { id: string; title: string }>; info: Map<string, LessonInfo> }> {
  const admin = createAdminClient()
  const plans = new Map<string, TargetPlan>()
  const planned = new Map<string, { id: string; title: string }>()
  const info = new Map<string, LessonInfo>()
  if (!slots.length) return { plans, planned, info }

  const targets = new Map<string, SlotView>()
  for (const s of slots) if (!targets.has(targetKey(s))) targets.set(targetKey(s), s)
  const groupIds = [...targets.values()].map(s => s.groupId).filter((x): x is string => !!x)
  const studentIds = [...targets.values()].map(s => s.studentId).filter((x): x is string => !!x)
  const members = [...new Set(slots.flatMap(s => s.memberIds))]
  const or = [groupIds.length ? `group_id.in.(${groupIds.join(',')})` : '', studentIds.length ? `student_id.in.(${studentIds.join(',')})` : ''].filter(Boolean).join(',')

  const slotIds = [...new Set(occ.map(o => o.slotId))].filter(id => /^[0-9a-f-]{36}$/i.test(id))
  const dates = [...new Set(occ.map(o => o.date))]
  const [progRes, skipRes, hitsRes, plannedRes] = await Promise.all([
    or ? admin.from('schedule_programs').select('group_id, student_id, program_id, programs(title)').or(or) : Promise.resolve({ data: [], error: null }),
    or ? admin.from('program_skips').select('group_id, student_id, program_id, lesson_id, skipped_at').or(or).order('skipped_at') : Promise.resolve({ data: [], error: null }),
    members.length ? admin.from('live_lesson_results').select('session_id, lesson_id, student_id, host_id, session_started_at, recorded_at').in('student_id', members).is('homework_id', null).not('lesson_id', 'is', null).limit(10000) : Promise.resolve({ data: [], error: null }),
    slotIds.length ? admin.from('schedule_lessons').select('slot_id, occurs_on, lesson_id, cancelled').in('slot_id', slotIds).in('occurs_on', dates) : Promise.resolve({ data: [], error: null }),
  ])
  const hits: ResultHit[] = (hitsRes.data ?? []).map(r => ({ sessionId: r.session_id as string, lessonId: r.lesson_id as string, studentId: r.student_id as string, at: ((r.session_started_at ?? r.recorded_at) as string | null) ?? '', hostId: (r.host_id as string | null) ?? null }))
  const progRows = (progRes.error ? [] : progRes.data ?? []) as unknown as { group_id: string | null; student_id: string | null; program_id: string; programs: { title: string } | null }[]
  const skipRows = (skipRes.error ? [] : skipRes.data ?? []) as { group_id: string | null; student_id: string | null; program_id: string; lesson_id: string }[]

  const programIds = [...new Set(progRows.map(p => p.program_id))]
  const [plRes, modRes] = await Promise.all([
    programIds.length ? admin.from('program_lessons').select('program_id, lesson_id, module_id, order_index').in('program_id', programIds) : Promise.resolve({ data: [] }),
    programIds.length ? admin.from('program_modules').select('id, program_id, position, title').in('program_id', programIds) : Promise.resolve({ data: [] }),
  ])
  const order = new Map<string, string[]>()
  for (const pid of programIds) {
    order.set(pid, programOrder(
      (modRes.data ?? []).filter(m => m.program_id === pid).map(m => ({ id: m.id as string, position: m.position as number })),
      (plRes.data ?? []).filter(l => l.program_id === pid).map(l => ({ lessonId: l.lesson_id as string, moduleId: (l.module_id as string | null) ?? null, orderIndex: l.order_index as number })),
    ))
  }

  // Suggestions from wishes and the map.
  let schoolLessons: { id: string; title: string; mapCodes: string[] }[] = []
  let wishRows: { student_id: string; cluster_code: string; lesson_id: string | null }[] = []
  let stateRows: { student_id: string; cluster_code: string; state: string }[] = []
  let clusterNames = new Map<string, string>()
  if (opts.suggestions !== false && members.length) {
    const [sl, w, st, cl] = await Promise.all([
      loadSchoolLessons<{ id: string; title: string; map_codes: string[] | null }>(admin, 'id, title, map_codes'),
      admin.from('learning_wishes').select('student_id, cluster_code, lesson_id').in('student_id', members).in('status', ['new', 'planned']),
      admin.from('student_cluster_states').select('student_id, cluster_code, state').in('student_id', members),
      admin.from('map_clusters').select('code, name'),
    ])
    schoolLessons = (sl ?? []).map(l => ({ id: l.id, title: l.title, mapCodes: l.map_codes ?? [] }))
    wishRows = (w.error ? [] : w.data ?? []) as typeof wishRows
    stateRows = (st.data ?? []) as typeof stateRows
    clusterNames = new Map((cl.data ?? []).map(c => [c.code as string, c.name as string]))
  }

  const lessonIds = new Set<string>([...order.values()].flat())
  for (const r of plannedRes.data ?? []) if (r.lesson_id) lessonIds.add(r.lesson_id as string)
  for (const r of wishRows) if (r.lesson_id) lessonIds.add(r.lesson_id)
  const lastByTarget = new Map([...targets].map(([k, s]) => [k, lastLesson(hits, s.memberIds)]))
  for (const l of lastByTarget.values()) if (l) lessonIds.add(l.lessonId)
  const known = new Map(schoolLessons.map(l => [l.id, l.title]))
  const missing = [...lessonIds].filter(id => !known.has(id))
  if (missing.length) {
    const { data } = await admin.from('lessons').select('id, title').in('id', missing)
    for (const l of data ?? []) known.set(l.id as string, l.title as string)
  }

  for (const [key, s] of targets) {
    const done = doneLessons(hits, s.memberIds)
    const prog = progRows.find(p => (s.groupId ? p.group_id === s.groupId : p.student_id === s.studentId))
    let program: TargetPlan['program'] = null
    if (prog) {
      const skips = skipRows.filter(k => k.program_id === prog.program_id && (s.groupId ? k.group_id === s.groupId : k.student_id === s.studentId))
      const step = programStep(order.get(prog.program_id) ?? [], done, new Set(skips.map(k => k.lesson_id)))
      program = { id: prog.program_id, title: prog.programs?.title ?? 'Program', step, nextTitle: step.nextId ? known.get(step.nextId) ?? null : null, lastSkippedId: skips.at(-1)?.lesson_id ?? null }
    }
    const members = new Set(s.memberIds)
    const exclude = new Set(done)
    if (program?.step.nextId) exclude.add(program.step.nextId)
    const wishes: Suggestion[] = []
    const seen = new Set<string>()
    const push = (list: Suggestion[], id: string, title: string, why: string) => { if (!seen.has(id) && !exclude.has(id)) { seen.add(id); list.push({ id, title, why }) } }
    const myWishes = wishRows.filter(w => members.has(w.student_id))
    for (const w of myWishes) if (w.lesson_id && known.has(w.lesson_id)) push(wishes, w.lesson_id, known.get(w.lesson_id)!, `Wish: ${clusterNames.get(w.cluster_code) ?? w.cluster_code}`)
    for (const w of myWishes) if (!w.lesson_id) for (const l of lessonsForTopic(w.cluster_code, schoolLessons, new Set([...exclude, ...seen]), 1)) push(wishes, l.id, l.title, `Wish: ${clusterNames.get(w.cluster_code) ?? w.cluster_code}`)
    const map: Suggestion[] = []
    for (const t of weakTopics(stateRows.filter(r => members.has(r.student_id)).map(r => ({ studentId: r.student_id, cluster: r.cluster_code, state: r.state })))) {
      for (const l of lessonsForTopic(t.cluster, schoolLessons, new Set([...exclude, ...seen]), 2)) {
        push(map, l.id, l.title, `${clusterNames.get(t.cluster) ?? t.cluster}${s.groupId ? ` · ${t.students} of ${members.size} working on it` : ''}`)
      }
    }
    const last = lastByTarget.get(key)
    const previous = last ? { title: known.get(last.lessonId) ?? 'Lesson', at: last.at, sessionId: last.hostId && last.hostId === opts.viewerId ? last.sessionId : null } : null
    plans.set(key, { program, wishes: wishes.slice(0, 3), map: map.slice(0, 3), previous })
  }

  for (const r of plannedRes.data ?? []) {
    if (r.lesson_id && !r.cancelled) planned.set(occKey(r.slot_id as string, r.occurs_on as string), { id: r.lesson_id as string, title: known.get(r.lesson_id as string) ?? 'Lesson' })
  }
  // Details of every suggested lesson (and the planned ones).
  const ids = new Set<string>([...planned.values()].map(p => p.id))
  for (const p of plans.values()) {
    if (p.program?.step.nextId) ids.add(p.program.step.nextId)
    for (const x of [...p.wishes, ...p.map]) ids.add(x.id)
  }
  if (ids.size) {
    const [{ data: rows }, { data: nodes }, { data: clusters }] = await Promise.all([
      admin.from('lessons').select('id, cover_image_url, level, map_codes').in('id', [...ids]),
      admin.from('map_nodes').select('code, can_do'),
      clusterNames.size ? Promise.resolve({ data: null }) : admin.from('map_clusters').select('code, name'),
    ])
    const names = clusterNames.size ? clusterNames : new Map((clusters ?? []).map(c => [c.code as string, c.name as string]))
    const canDo = new Map((nodes ?? []).map(n => [n.code as string, n.can_do as string]))
    const moduleTitle = new Map((modRes.data ?? []).map(m => [m.id as string, (m as { title?: string }).title ?? '']))
    const moduleOf = new Map<string, string>()
    for (const l of plRes.data ?? []) if (l.module_id && moduleTitle.get(l.module_id as string)) moduleOf.set(l.lesson_id as string, moduleTitle.get(l.module_id as string)!)
    for (const r of rows ?? []) {
      const codes = ((r.map_codes as string[] | null) ?? [])
      info.set(r.id as string, {
        cover: (r.cover_image_url as string | null) ?? null,
        level: (r.level as string | null) ?? null,
        module: moduleOf.get(r.id as string) ?? null,
        skills: codes.map(c => canDo.get(c) ?? names.get(c)).filter((x): x is string => !!x).slice(0, 3),
      })
    }
  }
  return { plans, planned, info }
}
