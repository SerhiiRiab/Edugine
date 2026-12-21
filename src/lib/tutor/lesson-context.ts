import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import type { MapState } from '@/lib/map/engine'
import { exerciseHints, lessonSkillCodes, type ExerciseHint, type ExerciseResult } from '@/lib/map/lesson'
import { PRACTICE_KIND } from '@/lib/map/practice'
import type { LessonFormTopic } from '@/components/tutor/lesson-form'

type Admin = ReturnType<typeof createAdminClient>

export interface HistoryRow {
  scope: 'node' | 'cluster'
  code: string
  state: MapState
  prevState: MapState | null
  source: string
  note: string | null
  by: string | null
  at: string
}

interface MapRef {
  clusters: { code: string; name: string; check_method: string }[]
  nodes: { code: string; cluster_code: string; can_do: string; level: string }[]
  nodesOf: Map<string, string[]>
  clusterOf: Map<string, string>
}

async function loadMapRef(admin: Admin): Promise<MapRef | null> {
  const [cl, nd] = await Promise.all([
    admin.from('map_clusters').select('code, name, check_method, position').order('position'),
    admin.from('map_nodes').select('code, cluster_code, can_do, level, position').order('position'),
  ])
  if (cl.error || nd.error) return null
  const nodes = nd.data ?? []
  const nodesOf = new Map<string, string[]>()
  for (const n of nodes) nodesOf.set(n.cluster_code, [...(nodesOf.get(n.cluster_code) ?? []), n.code])
  return { clusters: cl.data ?? [], nodes, nodesOf, clusterOf: new Map(nodes.map(n => [n.code, n.cluster_code])) }
}

function topicsFor(ref: MapRef, cState: Map<string, MapState>, nState: Map<string, MapState>): LessonFormTopic[] {
  return ref.clusters.map(c => ({
    code: c.code, name: c.name, speaking: c.check_method === 'speaking', state: cState.get(c.code) ?? 'fog',
    skills: ref.nodes.filter(n => n.cluster_code === c.code)
      .map(n => ({ code: n.code, canDo: n.can_do, level: n.level, state: nState.get(n.code) ?? 'fog' })),
  }))
}

/** Every topic with its skills and the student's states, plus the recent
 *  lesson / tutor changes (works without a test too: all fog). null when
 *  the map tables aren't there. */
export async function loadLessonContext(studentId: string) {
  const admin = createAdminClient()
  const [ref, cs, ns, hi] = await Promise.all([
    loadMapRef(admin),
    admin.from('student_cluster_states').select('cluster_code, state').eq('student_id', studentId),
    admin.from('student_node_states').select('node_code, state').eq('student_id', studentId),
    admin.from('student_map_history')
      .select('scope, code, state, prev_state, source, note, changed_by, created_at')
      .eq('student_id', studentId).in('source', ['lesson', 'tutor'])
      .order('created_at', { ascending: false }).limit(80),
  ])
  if (!ref) return null
  const topics = topicsFor(
    ref,
    new Map((cs.data ?? []).map(r => [r.cluster_code, r.state as MapState])),
    new Map((ns.data ?? []).map(r => [r.node_code, r.state as MapState])),
  )

  const byIds = [...new Set((hi.data ?? []).map(h => h.changed_by).filter(Boolean) as string[])]
  const { data: people } = byIds.length
    ? await admin.from('profiles').select('id, full_name, email').in('id', byIds)
    : { data: [] as { id: string; full_name: string | null; email: string | null }[] }
  const who = new Map((people ?? []).map(p => [p.id, p.full_name || p.email]))

  const history: HistoryRow[] = (hi.data ?? []).map(h => ({
    scope: h.scope as 'node' | 'cluster', code: h.code, state: h.state as MapState, prevState: (h.prev_state as MapState | null) ?? null,
    source: h.source, note: h.note, by: h.changed_by ? (who.get(h.changed_by) ?? null) : null, at: h.created_at,
  }))
  return { topics, history }
}

export interface SessionMapStudent {
  id: string
  name: string
  /** When the map was updated after this lesson; null = not yet. */
  updatedAt: string | null
  topics: LessonFormTopic[]
  hints: Record<string, ExerciseHint>
}

/**
 * «Update map» after one live lesson (stage 3a): the skills the lesson trains
 * (its map codes and its activities' codes) and, per signed-in student the
 * caller may teach (`studentIds`), their states, exercise hints and whether
 * the map was already updated. Service role; the caller checked the session
 * is theirs. `ready` is false before migration 131.
 */
export async function loadSessionMapContext(hostId: string, sessionId: string, studentIds: string[]) {
  if (studentIds.length === 0) return null
  const admin = createAdminClient()
  const [ref, res] = await Promise.all([
    loadMapRef(admin),
    admin.from('live_lesson_results')
      .select('lesson_id, set_id, mechanic_id, activity_index, student_id, participant_name, correct, incorrect, total, recorded_at')
      .eq('session_id', sessionId).eq('host_id', hostId).in('student_id', studentIds),
  ])
  if (!ref || res.error || !res.data?.length) return null
  const rows = res.data
  const lessonId = rows.find(r => r.lesson_id)?.lesson_id as string | undefined

  const [lesson, acts] = lessonId
    ? await Promise.all([
        admin.from('lessons').select('map_codes').eq('id', lessonId).maybeSingle(),
        admin.from('lesson_activities').select('content_set_id, position').eq('lesson_id', lessonId).order('position'),
      ])
    : [{ data: null }, { data: [] as { content_set_id: string; position: number }[] }]
  const setIds = [...new Set([
    ...(acts.data ?? []).map(a => a.content_set_id as string),
    ...rows.map(r => r.set_id as string | null).filter((x): x is string => !!x),
  ])]
  const [codes, cs, ns, upd] = await Promise.all([
    setIds.length ? admin.from('set_map_codes').select('set_id, code').in('set_id', setIds) : Promise.resolve({ data: [] as { set_id: string; code: string }[] }),
    admin.from('student_cluster_states').select('student_id, cluster_code, state').in('student_id', studentIds),
    admin.from('student_node_states').select('student_id, node_code, state').in('student_id', studentIds),
    admin.from('lesson_map_updates').select('student_id, updated_at').eq('session_id', sessionId),
  ])
  const setCode = new Map((codes.data ?? []).map(r => [r.set_id as string, r.code as string]))
  const focus = lessonSkillCodes([
    ...(((lesson.data as { map_codes?: string[] } | null)?.map_codes) ?? []),
    ...(acts.data ?? []).map(a => setCode.get(a.content_set_id as string)).filter((x): x is string => !!x),
  ], ref)

  const updated = new Map((upd.data ?? []).map(r => [r.student_id as string, r.updated_at as string]))
  const students: SessionMapStudent[] = []
  for (const id of studentIds) {
    const mine = rows.filter(r => r.student_id === id)
    if (!mine.length) continue
    // Joined twice (reload, another device): the latest result per activity.
    const latest = new Map<number, (typeof mine)[number]>()
    for (const r of mine) {
      const prev = latest.get(r.activity_index)
      if (!prev || r.recorded_at > prev.recorded_at) latest.set(r.activity_index, r)
    }
    const results: ExerciseResult[] = []
    for (const r of latest.values()) {
      const code = r.set_id ? setCode.get(r.set_id) : undefined
      const kind = r.mechanic_id ? PRACTICE_KIND[r.mechanic_id] : undefined
      if (!code || !kind || r.correct == null) continue
      const total = r.total && r.total > 0 ? r.total : r.correct + (r.incorrect ?? 0)
      results.push({ code, kind, correct: r.correct, total })
    }
    students.push({
      id,
      name: mine[0].participant_name as string,
      updatedAt: updated.get(id) ?? null,
      topics: topicsFor(
        ref,
        new Map((cs.data ?? []).filter(r => r.student_id === id).map(r => [r.cluster_code, r.state as MapState])),
        new Map((ns.data ?? []).filter(r => r.student_id === id).map(r => [r.node_code, r.state as MapState])),
      ),
      hints: exerciseHints(results, ref),
    })
  }
  return { focus, students, ready: !upd.error }
}
