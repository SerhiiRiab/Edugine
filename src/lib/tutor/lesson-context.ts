import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import type { MapState } from '@/lib/map/engine'
import type { LessonFormTopic } from '@/components/tutor/lesson-form'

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

/** What the lesson form needs (works without a test too: all fog) — every
 *  topic with its skills and their states — and the recent tutor changes.
 *  null when the map tables aren't there. */
export async function loadLessonContext(studentId: string) {
  const admin = createAdminClient()
  const [cl, nd, cs, ns, hi] = await Promise.all([
    admin.from('map_clusters').select('code, name, check_method, position').order('position'),
    admin.from('map_nodes').select('code, cluster_code, can_do, level, position').order('position'),
    admin.from('student_cluster_states').select('cluster_code, state').eq('student_id', studentId),
    admin.from('student_node_states').select('node_code, state').eq('student_id', studentId),
    admin.from('student_map_history')
      .select('scope, code, state, prev_state, source, note, changed_by, created_at')
      .eq('student_id', studentId).in('source', ['lesson', 'tutor'])
      .order('created_at', { ascending: false }).limit(80),
  ])
  if (cl.error || nd.error) return null
  const cState = new Map((cs.data ?? []).map(r => [r.cluster_code, r.state as MapState]))
  const nState = new Map((ns.data ?? []).map(r => [r.node_code, r.state as MapState]))
  const topics: LessonFormTopic[] = (cl.data ?? []).map(c => ({
    code: c.code, name: c.name, speaking: c.check_method === 'speaking', state: cState.get(c.code) ?? 'fog',
    skills: (nd.data ?? []).filter(n => n.cluster_code === c.code)
      .map(n => ({ code: n.code, canDo: n.can_do, level: n.level, state: nState.get(n.code) ?? 'fog' })),
  }))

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
