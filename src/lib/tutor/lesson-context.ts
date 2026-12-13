import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import type { MapEdge, MapState } from '@/lib/map/engine'
import type { LessonFormCluster } from '@/components/tutor/lesson-form'

export interface HistoryRow {
  code: string
  state: MapState
  prevState: MapState | null
  source: string
  note: string | null
  by: string | null
  at: string
}

/** What the lesson form needs (works without a test too: all fog) and the
 *  recent lesson / tutor changes. null when the map tables aren't there. */
export async function loadLessonContext(studentId: string) {
  const admin = createAdminClient()
  const [cl, ed, cs, hi] = await Promise.all([
    admin.from('map_clusters').select('code, name, check_method, position').order('position'),
    admin.from('map_cluster_edges').select('from_code, to_code, kind'),
    admin.from('student_cluster_states').select('cluster_code, state').eq('student_id', studentId),
    admin.from('student_map_history')
      .select('code, state, prev_state, source, note, changed_by, created_at')
      .eq('student_id', studentId).eq('scope', 'cluster').in('source', ['lesson', 'tutor'])
      .order('created_at', { ascending: false }).limit(50),
  ])
  if (cl.error || ed.error) return null
  const state = new Map((cs.data ?? []).map(r => [r.cluster_code, r.state as MapState]))
  const clusters: LessonFormCluster[] = (cl.data ?? []).map(c => ({
    code: c.code, name: c.name, checkMethod: c.check_method, state: state.get(c.code) ?? 'fog',
  }))

  const byIds = [...new Set((hi.data ?? []).map(h => h.changed_by).filter(Boolean) as string[])]
  const { data: people } = byIds.length
    ? await admin.from('profiles').select('id, full_name, email').in('id', byIds)
    : { data: [] as { id: string; full_name: string | null; email: string | null }[] }
  const who = new Map((people ?? []).map(p => [p.id, p.full_name || p.email]))

  const history: HistoryRow[] = (hi.data ?? []).map(h => ({
    code: h.code, state: h.state as MapState, prevState: (h.prev_state as MapState | null) ?? null,
    source: h.source, note: h.note, by: h.changed_by ? (who.get(h.changed_by) ?? null) : null, at: h.created_at,
  }))
  return { clusters, edges: (ed.data ?? []) as MapEdge[], history }
}
