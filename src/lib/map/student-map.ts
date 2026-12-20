import 'server-only'
import type { Goal } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import type { MapEdge, MapState } from './engine'
import { CLUSTER_SKILLS, nextSteps, type NextStepPick } from './next-steps'
import { guessFromLevel, guessFromTopic } from './guess'
import { applyPendingPractice } from './practice-server'

// A student's map as the /student screens show it: every cluster with its
// state (fog where nothing is known yet), the "can do" nodes inside, and the
// three next steps. Read with the service role; callers check who may see it.

/** guess: not checked, drawn «Схоже, знаєте» from its known topic or, in a topic
 *  the test doesn't check, from the student's level (lib/map/guess.ts);
 *  state is then 'knows' so counts and levels treat it like the colour shows. */
export interface MapNodeView { code: string; canDo: string; level: string; state: MapState; guess?: boolean }

export interface MapClusterView {
  code: string
  name: string
  level: string
  checkMethod: 'test' | 'speaking'
  state: MapState
  provisional: boolean
  /** Untested topic shown «Схоже, знаєте» from the student's level (guessFromLevel). */
  levelGuess?: boolean
  skill: string
  nodes: MapNodeView[]
}

export interface StudentMap {
  clusters: MapClusterView[]
  steps: (NextStepPick & { name: string; skill: string })[]
  updatedAt: string | null
  /** For the star map: prerequisites between clusters and between nodes. */
  clusterEdges: MapEdge[]
  nodeEdges: MapEdge[]
}

/** null = no map yet (no finished adaptive test), or 089 isn't applied. */
export async function loadStudentMap(studentId: string, goals: Goal[]): Promise<StudentMap | null> {
  const admin = createAdminClient()
  // Live lesson exercises first (plan stage 8): the map then shows them.
  await applyPendingPractice(admin, studentId).catch(e => console.error('[loadStudentMap] practice:', e))
  const [cl, ed, nd, cs, ns, ne] = await Promise.all([
    admin.from('map_clusters').select('code, name, level, check_method, position').order('position'),
    admin.from('map_cluster_edges').select('from_code, to_code, kind'),
    admin.from('map_nodes').select('code, cluster_code, can_do, level, position').order('position'),
    admin.from('student_cluster_states').select('cluster_code, state, provisional, updated_at').eq('student_id', studentId),
    admin.from('student_node_states').select('node_code, state').eq('student_id', studentId),
    admin.from('map_node_edges').select('from_code, to_code, kind'),
  ])
  if (cl.error || cs.error) {
    if (cl.error) console.error('[loadStudentMap]', cl.error.message)
    return null
  }
  if (!cs.data || cs.data.length === 0) return null

  const stateOf = new Map(cs.data.map(r => [r.cluster_code, r]))
  const nodeState = new Map((ns.data ?? []).map(r => [r.node_code, r.state as MapState]))

  const nodesOf = (code: string) => (nd.data ?? [])
    .filter(n => n.cluster_code === code)
    .map(n => ({ code: n.code, canDo: n.can_do, level: n.level, state: (nodeState.get(n.code) ?? 'fog') as MapState }))
  const byLevel = guessFromLevel((cl.data ?? []).map(c => ({
    code: c.code, checkMethod: c.check_method, state: ((stateOf.get(c.code)?.state as MapState) ?? 'fog'), nodes: nodesOf(c.code),
  })))

  const clusters: MapClusterView[] = (cl.data ?? []).map(c => {
    const s = stateOf.get(c.code)
    const raw = nodesOf(c.code)
    const guessed = guessFromTopic((s?.state as MapState) ?? 'fog', raw)
    for (const n of raw) if (byLevel.has(n.code)) guessed.add(n.code)
    // Every skill of an untested topic guessed → the topic itself reads «Схоже, знаєте».
    const levelGuess = raw.length > 0 && raw.every(n => byLevel.has(n.code))
    return {
      code: c.code,
      name: c.name,
      level: c.level,
      checkMethod: c.check_method,
      state: levelGuess ? 'knows' : (s?.state as MapState) ?? 'fog',
      provisional: levelGuess || Boolean(s?.provisional),
      ...(levelGuess ? { levelGuess: true } : {}),
      skill: CLUSTER_SKILLS[c.code] ?? c.name,
      nodes: raw.map(n => (guessed.has(n.code) ? { ...n, state: 'knows' as MapState, guess: true } : n)),
    }
  })

  const picks = nextSteps(
    (cl.data ?? []).map(c => ({ code: c.code, position: c.position })),
    (ed.data ?? []) as { from_code: string; to_code: string; kind: 'firm' | 'soft' }[],
    Object.fromEntries(clusters.map(c => [c.code, { state: c.state, provisional: c.provisional }])),
    goals,
  )
  const byCode = new Map(clusters.map(c => [c.code, c]))

  return {
    clusters,
    steps: picks.map(p => ({ ...p, name: byCode.get(p.code)?.name ?? p.code, skill: byCode.get(p.code)?.skill ?? p.code })),
    updatedAt: cs.data.reduce<string | null>((m, r) => (!m || r.updated_at > m ? r.updated_at : m), null),
    clusterEdges: (ed.data ?? []) as MapEdge[],
    nodeEdges: (ne.data ?? []) as MapEdge[],
  }
}
