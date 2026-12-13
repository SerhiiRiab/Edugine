import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  combineOutcomes, computeClusterStates, computeNodeStates, nextItem, settingsFromRows, DEFAULT_SETTINGS,
  type MapData, type MapItem, type Outcome, type Responses,
} from './engine'

// The real map, read from the seed migration (what Supabase gets).
function loadMap(): MapData {
  const sql = readFileSync(join(__dirname, '../../../supabase/migrations/089_competency_map.sql'), 'utf8')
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

const map = loadMap()
const itemOf = (code: string) => map.items.find(i => i.item_code === code)!

/** Run the adaptive test with a fictional student; returns the answers. */
function simulate(answer: (item: MapItem) => Outcome, settings = DEFAULT_SETTINGS) {
  const responses: Responses = new Map()
  const asked: string[] = []
  for (let guard = 0; guard < 100; guard++) {
    const step = nextItem(map, responses, settings)
    if (step.done) return { responses, asked, reason: step.reason }
    expect(responses.has(step.itemCode)).toBe(false) // never the same item twice
    asked.push(step.itemCode)
    responses.set(step.itemCode, answer(itemOf(step.itemCode)))
  }
  throw new Error('test did not end')
}

describe('seed data', () => {
  it('loads the whole map', () => {
    expect(map.clusters).toHaveLength(26)
    expect(map.nodes).toHaveLength(126)
    expect(map.nodeEdges).toHaveLength(99)
    expect(map.items).toHaveLength(60)
    expect(map.clusterEdges.filter(e => e.kind === 'firm').length).toBeGreaterThan(0)
  })
})

describe('fictional students', () => {
  it('1. Olena, a beginner: wrong or «Не знаю» everywhere → ends after the base block', () => {
    let n = 0
    const r = simulate(() => (n++ % 2 === 0 ? false : null))
    expect(r.reason).toBe('base_gate')
    expect(r.asked.length).toBeGreaterThanOrEqual(8)
    expect(r.asked.length).toBeLessThanOrEqual(12)
    expect(r.asked.every(c => map.clusters.find(k => k.code === itemOf(c).cluster_code)!.block === 'base')).toBe(true)
    const states = computeClusterStates(map, r.responses)
    expect(Object.values(states).some(s => s.state === 'knows')).toBe(false)
    expect(states.G7.state).toBe('fog') // never asked
    expect(states.G7.untested).toBe(true)
  })

  it('2. Taras, strong: everything right → the whole test, upper clusters confirmed', () => {
    const r = simulate(() => true)
    expect(r.reason).toBe('complete')
    expect(r.asked.length).toBeGreaterThanOrEqual(25)
    expect(r.asked.length).toBeLessThanOrEqual(40)
    // Upper block: a second production item where there is one.
    expect(r.asked).toContain('A18')
    expect(r.asked).toContain('B7')
    const states = computeClusterStates(map, r.responses)
    for (const c of map.clusters.filter(k => k.check_method === 'test')) expect(states[c.code].state).toBe('knows')
    expect(states.G4.provisional).toBe(false) // confirmed by two items
    expect(states.G1.provisional).toBe(true) // one production item only
    for (const c of map.clusters.filter(k => k.check_method === 'speaking')) expect(states[c.code].state).toBe('fog')
  })

  it('3. Iryna, passive: recognises but cannot produce → passive base, ends after middle', () => {
    const r = simulate(item => item.kind === 'recognition')
    expect(r.reason).toBe('middle_gate')
    const states = computeClusterStates(map, r.responses)
    for (const c of ['G1', 'G2', 'G3', 'G6', 'G14', 'L2']) expect(states[c].state).toBe('passive')
    expect(states.G4.untested).toBe(true)
  })

  it('4. Andrii fails G2 with both items → G7, G9 (and G5, G11) are not asked', () => {
    const g2 = new Set(map.items.filter(i => i.cluster_code === 'G2').map(i => i.item_code))
    const r = simulate(item => !g2.has(item.item_code))
    const askedClusters = new Set(r.asked.map(c => itemOf(c).cluster_code))
    for (const c of ['G7', 'G9', 'G5', 'G11', 'G8']) expect(askedClusters.has(c)).toBe(false)
    expect(askedClusters.has('G10')).toBe(true) // no firm G2 edge
    const states = computeClusterStates(map, r.responses)
    expect(states.G2.state).toBe('border') // G2 has no firm prerequisites
    expect(states.G7.state).toBe('fog')
    expect(states.G7.untested).toBe(true)
  })

  it('5. Sofia slips on G3 but masters G4 → G3 «знає» with a contradiction', () => {
    const responses: Responses = new Map<string, Outcome>([
      ['A7', false], ['B6', false], ['B5', false], // G3: wrong
      ['A18', true], ['B7', true], ['A19', true], // G4: right, firm on G3
    ])
    const states = computeClusterStates(map, responses)
    expect(states.G4.state).toBe('knows')
    expect(states.G3.state).toBe('knows')
    expect(states.G3.contradiction).toBe(true)
  })

  it('6. Maksym retakes: G1 was «знає», now a mistake → «згасає»', () => {
    const responses: Responses = new Map<string, Outcome>([['A1', false], ['B2', true]])
    expect(computeClusterStates(map, responses, { G1: 'knows' }).G1.state).toBe('fading')
    expect(computeClusterStates(map, responses).G1.state).not.toBe('fading')
  })
})

describe('state rules', () => {
  it('one right production → knows (provisional); one right recognition → passive (provisional)', () => {
    expect(computeClusterStates(map, new Map([['A1', true]])).G1).toMatchObject({ state: 'knows', provisional: true })
    expect(computeClusterStates(map, new Map([['B1', true]])).G1).toMatchObject({ state: 'passive', provisional: true })
  })

  it('only skips → fog, not border', () => {
    expect(computeClusterStates(map, new Map([['A1', null], ['B2', null]])).G1.state).toBe('fog')
  })

  it('a mistake with all firm prerequisites known → border, otherwise fog', () => {
    const base = new Map<string, Outcome>([['A13', false], ['A14', false]]) // G7 wrong
    expect(computeClusterStates(map, new Map([...base, ['A4', true], ['B3', true]])).G7.state).toBe('border')
    expect(computeClusterStates(map, new Map([...base, ['A4', false], ['B4', false]])).G7.state).toBe('fog')
  })

  it('G11: a mistake only in A25 is border even without G2', () => {
    const r = computeClusterStates(map, new Map<string, Outcome>([['B17', true], ['A25', false], ['A4', false], ['B4', false]]))
    expect(r.G11.state).toBe('border')
  })

  it('A30-style items: all statements must be right', () => {
    expect(combineOutcomes([true, true])).toBe(true)
    expect(combineOutcomes([true, false])).toBe(false)
    expect(combineOutcomes([true, null])).toBe(false)
    expect(combineOutcomes([null, null])).toBe(null)
  })

  it('nodes: answered → knows/border; untested → knows only through a firm dependant', () => {
    const nodes = computeNodeStates(map, new Map<string, Outcome>([['A22', true], ['A4', false]]))
    expect(nodes['G5.1']).toEqual({ state: 'knows', basis: 'item' })
    expect(nodes['G2.4']).toEqual({ state: 'border', basis: 'item' })
    expect(nodes['G2.2']).toEqual({ state: 'knows', basis: 'inferred' }) // G2.2 → G5.1 firm
    expect(nodes['G6.1']).toEqual({ state: 'fog', basis: 'untested' })
  })
})

describe('settings', () => {
  it('reads map_settings rows and keeps defaults for the rest', () => {
    expect(settingsFromRows([{ key: 'base_gate_min_known', value: 3 }, { key: 'x', value: 1 }]))
      .toEqual({ ...DEFAULT_SETTINGS, baseGateMinKnown: 3 })
  })

  it('a stricter base gate ends earlier', () => {
    const strict = simulate(item => item.kind === 'recognition', { ...DEFAULT_SETTINGS, baseGateMinKnown: 7 })
    expect(strict.reason).toBe('base_gate')
  })
})
