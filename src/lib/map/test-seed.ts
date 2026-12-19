// Test helper: the real map, read from the seed migration (what Supabase gets).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { MapData, MapItem } from './engine'

/** The latest migration carrying the generated seed (089, regenerated in 116, 118 and 119). */
const SEED_MIGRATION = '119_map_test_c1.sql'

export function loadMap(): MapData {
  const sql = readFileSync(join(__dirname, '../../../supabase/migrations/' + SEED_MIGRATION), 'utf8')
  const section = (table: string) => {
    const start = sql.indexOf(`INSERT INTO ${table} `)
    return sql.slice(start, sql.indexOf('ON CONFLICT', start))
  }
  const clusters = [...section('map_clusters').matchAll(/\('(\w+)', '(?:[^']|'')*', '[^']*', '(test|speaking)', (?:'(\w+)'|NULL), (\d+)\)/g)]
    .map(m => ({ code: m[1], check_method: m[2] as 'test' | 'speaking', block: (m[3] ?? null) as MapData['clusters'][number]['block'], position: Number(m[4]) }))
  const edges = (table: string) => [...section(table).matchAll(/\('([\w.]+)', '([\w.]+)', '(firm|soft)'\)/g)]
    .map(m => ({ from_code: m[1], to_code: m[2], kind: m[3] as 'firm' | 'soft' }))
  const nodes = [...section('map_nodes').matchAll(/\('([\w.]+)', '(\w+)', '\w+', /g)].map(m => ({ code: m[1], cluster_code: m[2] }))
  const items = [...section('map_items').matchAll(/\('(\w+)', '(\w+)', '([\w.]+)', '(production|recognition)', (\d+)\)/g)]
    .map(m => ({ item_code: m[1], cluster_code: m[2], node_code: m[3], kind: m[4] as MapItem['kind'], position: Number(m[5]) }))
  return { clusters, clusterEdges: edges('map_cluster_edges'), nodes, nodeEdges: edges('map_node_edges'), items }
}

