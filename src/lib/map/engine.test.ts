import { describe, expect, it } from 'vitest'
import {
  blocksWithItems, combineOutcomes, computeClusterStates, computeNodeStates, nextItem, settingsFromRows, DEFAULT_SETTINGS,
  type MapItem, type Outcome, type Responses,
} from './engine'
import { loadMap } from './test-seed'

const full = loadMap()
// The main test asks only the items of its own lesson (sets A–C); set D (124)
// lives in the «Topic Check» lesson, so simulations leave it out.
const map = { ...full, items: full.items.filter(i => !i.item_code.startsWith('D')) }
const itemOf = (code: string) => map.items.find(i => i.item_code === code)!

/** Run the adaptive test with a fictional student; returns the answers. */
const blockOf = (item: string) => map.clusters.find(k => k.code === itemOf(item).cluster_code)!.block
const C1_CLUSTERS = ['G17', 'G18', 'G19', 'L7', 'L8', 'R2']

function simulate(answer: (item: MapItem) => Outcome, settings = DEFAULT_SETTINGS, data = map) {
  const responses: Responses = new Map()
  const asked: string[] = []
  for (let guard = 0; guard < 100; guard++) {
    const step = nextItem(data, responses, settings)
    if (step.done) return { responses, asked, reason: step.reason }
    expect(responses.has(step.itemCode)).toBe(false) // never the same item twice
    asked.push(step.itemCode)
    responses.set(step.itemCode, answer(itemOf(step.itemCode)))
  }
  throw new Error('test did not end')
}

describe('seed data', () => {
  it('loads the whole map', () => {
    expect(map.clusters).toHaveLength(47)
    expect(map.nodes).toHaveLength(219)
    expect(map.nodeEdges).toHaveLength(166)
    expect(map.items).toHaveLength(73)
    expect(full.items).toHaveLength(204)
    expect(map.clusterEdges.filter(e => e.kind === 'firm').length).toBeGreaterThan(0)
  })

  it('119: the C1 clusters the test checks form the advanced block, each with a production and a recognition item', () => {
    for (const code of C1_CLUSTERS) {
      expect(map.clusters.find(c => c.code === code)?.block, code).toBe('advanced')
      const items = map.items.filter(i => i.cluster_code === code)
      expect(items.some(i => i.kind === 'production'), code).toBe(true)
      expect(items.some(i => i.kind === 'recognition'), code).toBe(true)
      expect(items.every(i => /^C\d+$/.test(i.item_code)), code).toBe(true)
    }
    expect(map.items.filter(i => i.item_code.startsWith('C'))).toHaveLength(13)
    expect(blocksWithItems(map)).toEqual(['base', 'middle', 'upper', 'advanced'])
  })

  it('118: C2, speaking and writing clusters have no items and stay out of the adaptive test', () => {
    for (const code of ['G20', 'L9', 'R3', 'F7', 'F8', 'F9', 'F10', 'W1']) {
      expect(map.clusters.find(c => c.code === code)?.block, code).toBeNull()
      expect(map.items.some(i => i.cluster_code === code), code).toBe(false)
      expect(map.nodes.some(n => n.cluster_code === code), code).toBe(true)
    }
  })

  it('128: the business topics are on the map but stay out of the adaptive test', () => {
    for (const code of ['L10', 'L11', 'F11', 'W2']) {
      expect(map.clusters.find(c => c.code === code)?.block, code).toBeNull()
      expect(full.items.some(i => i.cluster_code === code), code).toBe(false)
      expect(map.nodes.some(n => n.cluster_code === code), code).toBe(true)
    }
    expect(map.clusters.find(c => c.code === 'F11')?.check_method).toBe('speaking')
    expect(map.clusters.find(c => c.code === 'W2')?.check_method).toBe('speaking')
  })

  it('116: the A2 clusters without main-test items stay out of the adaptive test', () => {
    for (const code of ['G15', 'G16', 'F6']) {
      expect(map.clusters.find(c => c.code === code)?.block).toBeNull()
      expect(map.items.some(i => i.cluster_code === code)).toBe(false)
    }
  })

  it('124: set D has a production and a recognition item in every topic it covers', () => {
    const d = full.items.filter(i => i.item_code.startsWith('D'))
    expect(d).toHaveLength(131)
    for (const code of new Set(d.map(i => i.cluster_code))) {
      const items = d.filter(i => i.cluster_code === code)
      expect(items.length, code).toBeGreaterThanOrEqual(4)
      expect(items.some(i => i.kind === 'production'), code).toBe(true)
      expect(items.some(i => i.kind === 'recognition'), code).toBe(true)
    }
  })

  // L10 / L11 (128) get their set D items in the next wave; drop them from this list then.
  it('126: every skill the test can check has an item, set D included (G3.2 aside)', () => {
    const testClusters = new Set(full.clusters.filter(c => c.check_method === 'test' && !['G20', 'L9', 'R3', 'L10', 'L11'].includes(c.code)).map(c => c.code))
    const covered = new Set(full.items.map(i => i.node_code))
    const missing = full.nodes.filter(n => testClusters.has(n.cluster_code) && !covered.has(n.code)).map(n => n.code)
    expect(missing).toEqual(['G3.2'])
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

  it('2. Taras, strong: everything right → the whole test with the C1 part, upper clusters confirmed', () => {
    const r = simulate(() => true)
    expect(r.reason).toBe('complete')
    expect(r.asked.length).toBeGreaterThanOrEqual(30)
    expect(r.asked.length).toBeLessThanOrEqual(45)
    // C1 part: one production item per cluster, the C1 text's three questions in order.
    expect(r.asked.filter(c => blockOf(c) === 'advanced')).toEqual(['C1', 'C3', 'C5', 'C7', 'C9', 'C11', 'C12', 'C13'])
    // Upper block: a second production item where there is one.
    expect(r.asked).toContain('A18')
    expect(r.asked).toContain('B7')
    const states = computeClusterStates(map, r.responses)
    for (const c of map.clusters.filter(k => k.check_method === 'test' && k.block)) expect(states[c.code].state).toBe('knows')
    expect(states.G4.provisional).toBe(false) // confirmed by two items
    expect(states.G1.provisional).toBe(true) // one production item only
    for (const c of map.clusters.filter(k => k.check_method === 'speaking')) expect(states[c.code].state).toBe('fog')
  })

  it('7. Bohdan, solid B2 but not C1: everything right below C1, wrong in C1 → C1 part asked, C1 «межа»', () => {
    const r = simulate(item => blockOf(item.item_code) !== 'advanced' ? true : item.cluster_code === 'R2' ? null : false)
    expect(r.reason).toBe('complete')
    const states = computeClusterStates(map, r.responses)
    for (const c of ['G17', 'G18', 'G19', 'L7', 'L8']) expect(states[c].state, c).toBe('border')
    expect(states.R2.state).toBe('fog') // only «Не знаю»
    expect(r.asked).toContain('C2') // wrong production → a recognition item
  })

  it('8. Vira knows the middle but not the upper block → no C1 part (upper gate)', () => {
    const r = simulate(item => blockOf(item.item_code) !== 'upper' && blockOf(item.item_code) !== 'advanced')
    expect(r.reason).toBe('upper_gate')
    expect(r.asked.some(c => blockOf(c) === 'advanced')).toBe(false)
    const states = computeClusterStates(map, r.responses)
    expect(states.G17.untested).toBe(true)
  })

  it('9. a bank lesson without the set C lines: three parts, no C1 item, ends «complete»', () => {
    const old = { ...map, items: map.items.filter(i => !i.item_code.startsWith('C')) }
    expect(blocksWithItems(old)).toEqual(['base', 'middle', 'upper'])
    const r = simulate(() => true, DEFAULT_SETTINGS, old)
    expect(r.reason).toBe('complete')
    expect(r.asked.some(c => c.startsWith('C'))).toBe(false)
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

  it('reads the upper gate', () => {
    expect(settingsFromRows([{ key: 'upper_gate_min_ratio', value: 1 }]).upperGateMinRatio).toBe(1)
  })

  it('a stricter base gate ends earlier', () => {
    const strict = simulate(item => item.kind === 'recognition', { ...DEFAULT_SETTINGS, baseGateMinKnown: 7 })
    expect(strict.reason).toBe('base_gate')
  })
})
