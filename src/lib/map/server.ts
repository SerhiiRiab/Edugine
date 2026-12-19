import 'server-only'
import type { createAdminClient } from '@/lib/supabase/admin'
import { topicCheckPrevious, topicCheckResult } from './topic-check'
import {
  combineOutcomes, computeClusterStates, computeNodeStates, settingsFromRows,
  type AdaptiveSettings, type MapData, type MapState, type Outcome, type Responses,
} from './engine'

// Database side of the competency map (089 tables). Server only, service
// role: reads the reference data, turns a session's item_responses into
// engine input, and writes the student's map after a test.

type Admin = ReturnType<typeof createAdminClient>

/** The reference map, or null when 089 hasn't been run yet. */
export async function loadMapData(admin: Admin): Promise<MapData | null> {
  const [clusters, clusterEdges, nodes, nodeEdges, items] = await Promise.all([
    admin.from('map_clusters').select('code, block, check_method, position'),
    admin.from('map_cluster_edges').select('from_code, to_code, kind'),
    admin.from('map_nodes').select('code, cluster_code'),
    admin.from('map_node_edges').select('from_code, to_code, kind'),
    admin.from('map_items').select('item_code, cluster_code, node_code, kind, position, active'),
  ])
  if (clusters.error || clusterEdges.error || nodes.error || nodeEdges.error || items.error) return null
  if (!clusters.data?.length || !items.data?.length) return null
  return {
    clusters: clusters.data as MapData['clusters'],
    clusterEdges: clusterEdges.data as MapData['clusterEdges'],
    nodes: nodes.data as MapData['nodes'],
    nodeEdges: nodeEdges.data as MapData['nodeEdges'],
    items: items.data as MapData['items'],
  }
}

export async function loadSettings(admin: Admin): Promise<AdaptiveSettings> {
  const { data } = await admin.from('map_settings').select('key, value')
  return settingsFromRows((data ?? []) as Array<{ key: string; value: unknown }>)
}

/** One outcome per map item code. Several rows under one code (the two
 *  statements of A30) are combined; rows without a map code are ignored. */
export async function sessionResponses(admin: Admin, sessionId: string, map: MapData): Promise<Responses> {
  const { data } = await admin
    .from('item_responses')
    .select('item_code, auto_correct, answered_at')
    .eq('session_id', sessionId)
    .order('answered_at', { ascending: true })
  const known = new Set(map.items.map(i => i.item_code))
  const byCode = new Map<string, Outcome[]>()
  for (const r of data ?? []) {
    const code = r.item_code as string | null
    if (!code || !known.has(code)) continue
    byCode.set(code, [...(byCode.get(code) ?? []), (r.auto_correct as Outcome) ?? null])
  }
  return new Map([...byCode].map(([code, outs]) => [code, combineOutcomes(outs)]))
}

/**
 * Recompute the student's map from this test and store it: current cluster
 * and node states, plus a history row for every change. Called on Finish.
 * Returns false (and logs) on failure; the test itself is already saved.
 */
export async function recomputeMap(
  admin: Admin,
  studentId: string,
  sessionId: string,
  /** «Перевірити» (125): only this topic and its skills are written, from
   *  `allAnswers` (every answer of the student, latest per item). */
  focus?: { cluster: string; allAnswers: (map: MapData) => Promise<Responses> },
): Promise<boolean> {
  try {
    const map = await loadMapData(admin)
    if (!map) return false
    const responses = focus ? await focus.allAnswers(map) : await sessionResponses(admin, sessionId, map)
    if (responses.size === 0) return true

    const [{ data: prevClusters }, { data: prevNodes }] = await Promise.all([
      admin.from('student_cluster_states').select('cluster_code, state, provisional').eq('student_id', studentId),
      admin.from('student_node_states').select('node_code, state').eq('student_id', studentId),
    ])
    const previous: Record<string, MapState> = focus
      ? topicCheckPrevious((prevClusters ?? []) as Array<{ cluster_code: string; state: string; provisional?: boolean | null }>)
      : Object.fromEntries((prevClusters ?? []).map(r => [r.cluster_code, r.state as MapState]))
    const previousNodes: Record<string, MapState> = Object.fromEntries((prevNodes ?? []).map(r => [r.node_code, r.state as MapState]))

    const allClusters = computeClusterStates(map, responses, previous)
    const allNodes = computeNodeStates(map, responses)
    const focusNodes = focus ? new Set(map.nodes.filter(n => n.cluster_code === focus.cluster).map(n => n.code)) : null
    const clusters = focus
      ? { [focus.cluster]: topicCheckResult(allClusters[focus.cluster],
          map.items.filter(i => i.cluster_code === focus.cluster && responses.has(i.item_code)).map(i => responses.get(i.item_code) as Outcome)) }
      : allClusters
    // A topic check leaves skills nobody answered as they were (a tutor may have set them).
    const nodes = focusNodes
      ? Object.fromEntries(Object.entries(allNodes).filter(([code, r]) => focusNodes.has(code) && r.basis !== 'untested'))
      : allNodes
    const now = new Date().toISOString()

    const { error: cErr } = await admin.from('student_cluster_states').upsert(
      Object.entries(clusters).map(([code, r]) => ({
        student_id: studentId, cluster_code: code, state: r.state, provisional: r.provisional,
        contradiction: r.contradiction, source: 'test', session_id: sessionId, updated_at: now,
      })),
      { onConflict: 'student_id,cluster_code' },
    )
    const { error: nErr } = Object.keys(nodes).length === 0 ? { error: null } : await admin.from('student_node_states').upsert(
      Object.entries(nodes).map(([code, r]) => ({
        student_id: studentId, node_code: code, state: r.state, basis: r.basis,
        source: 'test', session_id: sessionId, updated_at: now,
      })),
      { onConflict: 'student_id,node_code' },
    )

    const history = [
      ...Object.entries(clusters)
        .filter(([code, r]) => previous[code] !== r.state)
        .map(([code, r]) => ({
          student_id: studentId, scope: 'cluster', code, state: r.state, prev_state: previous[code] ?? null,
          provisional: r.provisional, contradiction: r.contradiction, source: 'test', session_id: sessionId,
        })),
      ...Object.entries(nodes)
        .filter(([code, r]) => previousNodes[code] !== r.state)
        .map(([code, r]) => ({
          student_id: studentId, scope: 'node', code, state: r.state, prev_state: previousNodes[code] ?? null,
          provisional: false, contradiction: false, source: 'test', session_id: sessionId,
        })),
    ]
    const { error: hErr } = history.length ? await admin.from('student_map_history').insert(history) : { error: null }

    if (cErr || nErr || hErr) {
      console.error('[recomputeMap] write failed:', cErr?.message ?? nErr?.message ?? hErr?.message)
      return false
    }
    return true
  } catch (e) {
    console.error('[recomputeMap] failed:', e)
    return false
  }
}
