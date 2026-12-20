// Test helper: the real map, read from the seed migration (what Supabase gets).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { MapData, MapItem } from './engine'

/** The latest migration carrying the whole generated seed (089, regenerated in 116, 118, 119 and 128; since 128 it also carries sets C and D). */
const SEED_MIGRATION = '128_map_business.sql'
/** Later migrations that only add map_items rows (124 / 126 are inside 128; 129: set D for L10 / L11). */
const ITEM_MIGRATIONS = ['129_map_set_d_business.sql']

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
  const itemsOf = (text: string) => [...text.matchAll(/\('(\w+)', '(\w+)', '([\w.]+)', '(production|recognition)', (\d+)\)/g)]
    .map(m => ({ item_code: m[1], cluster_code: m[2], node_code: m[3], kind: m[4] as MapItem['kind'], position: Number(m[5]) }))
  const items = [
    ...itemsOf(section('map_items')),
    ...ITEM_MIGRATIONS.flatMap(f => itemsOf(readFileSync(join(__dirname, '../../../supabase/migrations/' + f), 'utf8'))),
  ]
  return { clusters, clusterEdges: edges('map_cluster_edges'), nodes, nodeEdges: edges('map_node_edges'), items }
}

