import 'server-only'
import type { createAdminClient } from '@/lib/supabase/admin'
import type { MapState } from './engine'
import { newPracticeRows, practiceChanges, type CodeState, type LiveResultRow, type PracticeRow } from './practice'

// Exercises update the map (plan stage 8, 127). Called before a student's
// map is read (loadStudentMap: the student's pages and the staff student
// pages), so a lesson shows on the map at once even when the host just
// closed the window. Service role. Cheap when nothing is new: two reads.

type Admin = ReturnType<typeof createAdminClient>

const NOTE = 'Live lesson exercises'

/** Read the student's new live results into map_practice and move the map. Returns the number of map changes. */
export async function applyPendingPractice(admin: Admin, studentId: string): Promise<number> {
  const [res, seen] = await Promise.all([
    admin.from('live_lesson_results')
      .select('id, session_id, set_id, mechanic_id, correct, incorrect, total, answered_at, recorded_at')
      .eq('student_id', studentId)
      .not('set_id', 'is', null)
      .not('correct', 'is', null)
      .order('recorded_at', { ascending: false })
      .limit(1000),
    admin.from('map_practice').select('result_id, result_recorded_at').eq('student_id', studentId).limit(5000),
  ])
  // Before 127 map_practice is missing: nothing to do.
  if (res.error || seen.error || !res.data?.length) return 0
  const read = new Map((seen.data ?? []).map(r => [r.result_id as string, r.result_recorded_at as string]))
  const results = res.data as LiveResultRow[]
  const pending = results.filter(r => !read.has(r.id) || (read.get(r.id) as string) < r.recorded_at)
  if (pending.length === 0) return 0

  const setIds = [...new Set(pending.map(r => r.set_id as string))]
  const { data: codeRows, error: codeErr } = await admin.from('set_map_codes').select('set_id, code').in('set_id', setIds)
  if (codeErr) return 0
  const setCodes = Object.fromEntries((codeRows ?? []).map(r => [r.set_id as string, r.code as string]))
  const fresh = newPracticeRows(pending, read, setCodes)
  if (fresh.length === 0) return 0

  // Only a student who has a map (took the test): practice adds to it.
  const { count } = await admin.from('student_cluster_states').select('cluster_code', { count: 'exact', head: true }).eq('student_id', studentId)
  if (!count) return 0

  const { error: pErr } = await admin.from('map_practice').upsert(
    fresh.map(r => ({ ...r, student_id: studentId })),
    { onConflict: 'result_id' },
  )
  if (pErr) {
    console.error('[practice] map_practice:', pErr.message)
    return 0
  }

  const [nodes, all] = await Promise.all([
    admin.from('map_nodes').select('code, cluster_code'),
    admin.from('map_practice')
      .select('result_id, code, kind, outcome, correct, total, session_id, answered_at, result_recorded_at')
      .eq('student_id', studentId)
      .limit(5000),
  ])
  if (nodes.error || all.error) return 0
  const clusterOfNode = new Map((nodes.data ?? []).map(n => [n.code as string, n.cluster_code as string]))
  const touched = [...new Set(fresh.map(r => r.code))]
  const clusterCodes = [...new Set(touched.map(c => clusterOfNode.get(c) ?? c))]
  const nodeCodes = touched.filter(c => clusterOfNode.has(c))

  const [cs, ns, hist] = await Promise.all([
    admin.from('student_cluster_states').select('cluster_code, state, source, updated_at').eq('student_id', studentId).in('cluster_code', clusterCodes),
    nodeCodes.length
      ? admin.from('student_node_states').select('node_code, state, source, updated_at').eq('student_id', studentId).in('node_code', nodeCodes)
      : Promise.resolve({ data: [] as { node_code: string; state: string; source: string; updated_at: string }[], error: null }),
    // The last change that wasn't practice, for codes practice already moved.
    admin.from('student_map_history').select('code, created_at').eq('student_id', studentId)
      .neq('source', 'practice').in('code', [...clusterCodes, ...nodeCodes])
      .order('created_at', { ascending: false }).limit(1000),
  ])
  if (cs.error || ns.error || hist.error) return 0
  const lastOther = new Map<string, string>()
  for (const h of hist.data ?? []) if (!lastOther.has(h.code as string)) lastOther.set(h.code as string, h.created_at as string)
  const stateOf = (code: string, state: string, source: string, updatedAt: string): [string, CodeState] =>
    [code, { state: state as MapState, since: source === 'practice' ? lastOther.get(code) ?? null : updatedAt }]
  const current = new Map<string, CodeState>([
    ...(cs.data ?? []).map(r => stateOf(r.cluster_code, r.state, r.source, r.updated_at)),
    ...(ns.data ?? []).map(r => stateOf(r.node_code, r.state, r.source, r.updated_at)),
  ])

  const changes = practiceChanges(touched, clusterOfNode, current, all.data as PracticeRow[])
  if (changes.length === 0) return 0
  const now = new Date().toISOString()
  const clusterUps = changes.filter(c => c.scope === 'cluster').map(c => ({
    student_id: studentId, cluster_code: c.code, state: c.state, provisional: false, contradiction: false,
    source: 'practice', session_id: null, updated_at: now,
  }))
  const nodeUps = changes.filter(c => c.scope === 'node').map(c => ({
    student_id: studentId, node_code: c.code, state: c.state, basis: 'item',
    source: 'practice', session_id: null, updated_at: now,
  }))
  const [e1, e2] = await Promise.all([
    clusterUps.length ? admin.from('student_cluster_states').upsert(clusterUps, { onConflict: 'student_id,cluster_code' }) : Promise.resolve({ error: null }),
    nodeUps.length ? admin.from('student_node_states').upsert(nodeUps, { onConflict: 'student_id,node_code' }) : Promise.resolve({ error: null }),
  ])
  if (e1.error || e2.error) {
    console.error('[practice] states:', e1.error?.message ?? e2.error?.message)
    return 0
  }
  const { error: hErr } = await admin.from('student_map_history').insert(changes.map(c => ({
    student_id: studentId, scope: c.scope, code: c.code, state: c.state, prev_state: c.prev,
    provisional: false, contradiction: false, source: 'practice', session_id: null, changed_by: null, note: NOTE,
  })))
  if (hErr) console.error('[practice] history:', hErr.message)
  return changes.length
}
