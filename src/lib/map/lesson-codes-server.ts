import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { MapCodeOption } from './lesson-codes'

/** Every cluster and node code in map order (cluster, then its nodes). */
export async function loadMapCodeOptions(supabase: SupabaseClient): Promise<MapCodeOption[]> {
  const [clusters, nodes] = await Promise.all([
    supabase.from('map_clusters').select('code, name, level, position').order('position'),
    supabase.from('map_nodes').select('code, cluster_code, level, can_do, position').order('position'),
  ])
  if (clusters.error || nodes.error) return []
  const byCluster = new Map<string, MapCodeOption[]>()
  for (const n of nodes.data ?? []) {
    const list = byCluster.get(n.cluster_code) ?? []
    list.push({ code: n.code, label: n.can_do, level: n.level, isCluster: false })
    byCluster.set(n.cluster_code, list)
  }
  const out: MapCodeOption[] = []
  for (const c of clusters.data ?? []) {
    out.push({ code: c.code, label: c.name, level: c.level, isCluster: true })
    out.push(...(byCluster.get(c.code) ?? []))
  }
  return out
}
