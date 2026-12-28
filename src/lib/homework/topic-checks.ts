import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { canOfferTopicCheck } from '@/lib/map/topic-check'
import { topicCheckRemaining } from '@/lib/map/topic-check-server'

/**
 * Homework review (owner, 2026-12-28): the topics of the activities with
 * mistakes the student can check with new tasks («Перевірити» on the map,
 * 125): they have a map, the topic isn't firmly known, and set D still has
 * items they never answered. Quiet when the map isn't there.
 */
export async function topicChecksFor(studentId: string, clusters: string[]): Promise<{ code: string; name: string; left: number }[]> {
  const codes = [...new Set(clusters)]
  if (!codes.length) return []
  const admin = createAdminClient()
  const [{ data: states }, { data: names }, remaining] = await Promise.all([
    admin.from('student_cluster_states').select('cluster_code, state, provisional').eq('student_id', studentId).in('cluster_code', codes),
    admin.from('map_clusters').select('code, name').in('code', codes),
    topicCheckRemaining(admin, studentId).catch(() => ({} as Record<string, number>)),
  ])
  const stateOf = new Map((states ?? []).map(s => [s.cluster_code as string, s]))
  const nameOf = new Map((names ?? []).map(n => [n.code as string, n.name as string]))
  return codes.flatMap(code => {
    const st = stateOf.get(code)
    const left = remaining[code] ?? 0
    if (!st || left <= 0 || !canOfferTopicCheck(st.state as string, !!st.provisional)) return []
    return [{ code, name: nameOf.get(code) ?? code, left }]
  })
}
