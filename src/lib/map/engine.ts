// Competency map engine: state rules (docs/karta/spec.md «Правила станів»)
// and the adaptive choice of the next item (docs/karta/adaptive.md).
// Pure functions, no database — the same module decides what to ask next
// and what the map shows, and it is unit-tested (engine.test.ts).

export type MapState = 'knows' | 'passive' | 'border' | 'fog' | 'fading'
export type Block = 'base' | 'middle' | 'upper' | 'advanced'
export type ItemKind = 'production' | 'recognition'
/** One item's result: true / false / null = skipped («Не знаю»). */
export type Outcome = boolean | null

export interface MapCluster { code: string; block: Block | null; check_method: 'test' | 'speaking'; position: number }
export interface MapEdge { from_code: string; to_code: string; kind: 'firm' | 'soft' }
export interface MapNode { code: string; cluster_code: string }
export interface MapItem { item_code: string; cluster_code: string; node_code: string; kind: ItemKind; position: number; active?: boolean }

export interface MapData {
  clusters: MapCluster[]
  clusterEdges: MapEdge[]
  nodes: MapNode[]
  nodeEdges: MapEdge[]
  items: MapItem[]
}

export interface AdaptiveSettings {
  /** After the base block: end if fewer base clusters are knows/passive. */
  baseGateMinKnown: number
  /** After the middle block: end if the share of knows clusters is lower. */
  middleGateMinRatio: number
  /** Upper block: a second production item for a provisional «knows». */
  confirmUpperProvisional: boolean
  /** After the upper block: no C1 block if the share of knows clusters is lower. */
  upperGateMinRatio: number
}

export const DEFAULT_SETTINGS: AdaptiveSettings = {
  baseGateMinKnown: 2,
  middleGateMinRatio: 0.5,
  confirmUpperProvisional: true,
  upperGateMinRatio: 0.6,
}

export interface ClusterResult {
  state: MapState
  /** «попередньо»: decided by one item, or filled in by a firm edge. */
  provisional: boolean
  /** A firm-edge inference overrode a wrong answer in this cluster. */
  contradiction: boolean
  /** The test asked nothing here (or the student skipped everything). */
  untested: boolean
}

export interface NodeResult {
  state: MapState
  basis: 'item' | 'inferred' | 'untested'
}

/** Item results keyed by item code. A30-style items (several statements
 *  under one code) are combined with combineOutcomes before this. */
export type Responses = Map<string, Outcome>

/** Several answers that make one item: correct only if all are, skipped
 *  only if all are skipped, otherwise wrong. */
export function combineOutcomes(outcomes: Outcome[]): Outcome {
  if (outcomes.length === 0 || outcomes.every(o => o === null)) return null
  return outcomes.every(o => o === true)
}

// Reading clusters (R1, R2): one text, every question in order (nextInCluster).

// Spec exception: in G11 a mistake only in A25 (reported question) is
// «межа», never «туман», whatever the prerequisites.
const BORDER_ONLY_ITEMS: Record<string, string> = { G11: 'A25' }

// ── Helpers ─────────────────────────────────────────────────────────────────

function activeItems(data: MapData, cluster: string): MapItem[] {
  return data.items
    .filter(i => i.cluster_code === cluster && i.active !== false)
    .sort((a, b) => a.position - b.position)
}

function firmPrereqs(edges: MapEdge[], code: string): string[] {
  return edges.filter(e => e.kind === 'firm' && e.to_code === code).map(e => e.from_code)
}

/** Clusters ordered so firm prerequisites come first. */
function topoOrder(data: MapData): string[] {
  const codes = [...data.clusters].sort((a, b) => a.position - b.position).map(c => c.code)
  const seen = new Set<string>()
  const out: string[] = []
  const visit = (c: string, stack: Set<string>) => {
    if (seen.has(c) || stack.has(c)) return
    stack.add(c)
    for (const p of firmPrereqs(data.clusterEdges, c)) visit(p, stack)
    stack.delete(c)
    seen.add(c)
    out.push(c)
  }
  for (const c of codes) visit(c, new Set())
  return out
}

function evidence(data: MapData, cluster: string, responses: Responses) {
  return activeItems(data, cluster)
    .filter(i => responses.has(i.item_code))
    .map(i => ({ code: i.item_code, kind: i.kind, outcome: responses.get(i.item_code) as Outcome }))
}

// ── Cluster states ──────────────────────────────────────────────────────────

/**
 * The map's cluster states from one test's answers.
 * `previous` (the student's map before this test) only matters for
 * «згасає»: a cluster that was «знає» and now has a mistake.
 */
export function computeClusterStates(
  data: MapData,
  responses: Responses,
  previous: Record<string, MapState> = {},
): Record<string, ClusterResult> {
  const order = topoOrder(data)
  const out: Record<string, ClusterResult> = {}

  const decide = (code: string): ClusterResult => {
    const cluster = data.clusters.find(c => c.code === code)
    const ev = cluster?.check_method === 'test' ? evidence(data, code, responses) : []
    const fog: ClusterResult = { state: 'fog', provisional: false, contradiction: false, untested: true }
    if (ev.length === 0 || ev.every(e => e.outcome === null)) return fog

    const wrong = ev.filter(e => e.outcome === false)
    const notRight = ev.filter(e => e.outcome !== true)
    const right = ev.filter(e => e.outcome === true)

    if (previous[code] === 'knows' && wrong.length > 0) {
      return { state: 'fading', provisional: false, contradiction: false, untested: false }
    }
    if (notRight.length === 0) {
      const hasProduction = ev.some(e => e.kind === 'production')
      return { state: hasProduction ? 'knows' : 'passive', provisional: ev.length === 1, contradiction: false, untested: false }
    }
    const recognitionRight = right.some(e => e.kind === 'recognition')
    const productionMissed = notRight.some(e => e.kind === 'production')
    if (recognitionRight && productionMissed && notRight.every(e => e.kind === 'production')) {
      return { state: 'passive', provisional: false, contradiction: false, untested: false }
    }
    const onlyBorderItem = BORDER_ONLY_ITEMS[code]
    if (onlyBorderItem && notRight.length === 1 && notRight[0].code === onlyBorderItem) {
      return { state: 'border', provisional: false, contradiction: false, untested: false }
    }
    // Only skips besides the right answers: still unclear → fog.
    if (wrong.length === 0) return { state: 'fog', provisional: false, contradiction: false, untested: false }
    const prereqsKnown = firmPrereqs(data.clusterEdges, code).every(p => out[p]?.state === 'knows')
    return { state: prereqsKnown ? 'border' : 'fog', provisional: false, contradiction: false, untested: false }
  }

  // 1. Raw states, prerequisites first.
  for (const code of order) out[code] = decide(code)

  // 2. Firm edges downwards: a cluster the student knows (decided, not
  //    provisional) means its firm prerequisites are known too. Overriding a
  //    mistake is recorded as a contradiction; filling an untested cluster
  //    is marked provisional.
  const inferred = new Set<string>()
  for (const code of [...order].reverse()) {
    const r = out[code]
    if (r.state !== 'knows' || (r.provisional && !inferred.has(code))) continue
    for (const p of firmPrereqs(data.clusterEdges, code)) {
      const pr = out[p]
      if (pr.state === 'knows') continue
      const hadMistake = evidence(data, p, responses).some(e => e.outcome === false)
      out[p] = { state: 'knows', provisional: !hadMistake, contradiction: hadMistake, untested: pr.untested }
      inferred.add(p)
    }
  }

  // 3. Border / fog again where prerequisites changed in step 2.
  for (const code of order) {
    if (inferred.has(code)) continue
    const r = out[code]
    if (r.state === 'border' || r.state === 'fog') {
      const again = decide(code)
      if (again.state !== r.state) out[code] = again
    }
  }
  return out
}

// ── Node states ─────────────────────────────────────────────────────────────

/** Answered item → its node; a node with no answer is «знає» when a node
 *  that firmly depends on it is known, otherwise fog. */
export function computeNodeStates(data: MapData, responses: Responses): Record<string, NodeResult> {
  const out: Record<string, NodeResult> = {}
  for (const n of data.nodes) {
    const outcomes = data.items
      .filter(i => i.node_code === n.code && responses.has(i.item_code))
      .map(i => responses.get(i.item_code) as Outcome)
    if (outcomes.length === 0 || outcomes.every(o => o === null)) out[n.code] = { state: 'fog', basis: 'untested' }
    else if (outcomes.some(o => o === false)) out[n.code] = { state: 'border', basis: 'item' }
    else if (outcomes.every(o => o === true)) out[n.code] = { state: 'knows', basis: 'item' }
    else out[n.code] = { state: 'fog', basis: 'item' }
  }
  // Fill untested nodes from firm dependents until nothing changes.
  let changed = true
  while (changed) {
    changed = false
    for (const n of data.nodes) {
      if (out[n.code].basis !== 'untested') continue
      const known = data.nodeEdges.some(e => e.kind === 'firm' && e.from_code === n.code && out[e.to_code]?.state === 'knows')
      if (known) { out[n.code] = { state: 'knows', basis: 'inferred' }; changed = true }
    }
  }
  return out
}

// ── Adaptive next item ──────────────────────────────────────────────────────

export type NextStep =
  | { done: false; itemCode: string; clusterCode: string; block: Block; part: number }
  | { done: true; reason: 'complete' | 'base_gate' | 'middle_gate' | 'upper_gate' }

const BLOCKS: Block[] = ['base', 'middle', 'upper', 'advanced']

function testClusters(data: MapData, block: Block): MapCluster[] {
  return data.clusters
    .filter(c => c.block === block && c.check_method === 'test')
    .sort((a, b) => a.position - b.position)
}

/** Blocks this bank can ask anything from (a block whose clusters have no
 *  items yet — the C1 block before its items are in the lesson — is left
 *  out, so the student sees «Частина N з 3», not «з 4»). */
export function blocksWithItems(data: MapData): Block[] {
  return BLOCKS.filter(b => testClusters(data, b).some(c => activeItems(data, c.code).length > 0))
}

/** Both items of a cluster asked and none right: its dependants are skipped. */
function failedBoth(data: MapData, cluster: string, responses: Responses): boolean {
  const ev = evidence(data, cluster, responses)
  return ev.length >= 2 && ev.every(e => e.outcome !== true)
}

/** Not asked: a firm prerequisite failed both items, or is itself not asked
 *  for that reason (G2 failed → G7 skipped → G8 skipped). */
function blocked(data: MapData, cluster: string, responses: Responses, seen = new Set<string>()): boolean {
  if (seen.has(cluster)) return false
  seen.add(cluster)
  return firmPrereqs(data.clusterEdges, cluster)
    .some(p => failedBoth(data, p, responses) || blocked(data, p, responses, seen))
}

function nextInCluster(data: MapData, cluster: string, block: Block, responses: Responses, settings: AdaptiveSettings): string | null {
  const items = activeItems(data, cluster)
  const unanswered = (xs: MapItem[]) => xs.find(i => !responses.has(i.item_code))
  // Reading: one text, every question in order.
  if (cluster.startsWith('R')) return unanswered(items)?.item_code ?? null

  const prods = items.filter(i => i.kind === 'production')
  const recs = items.filter(i => i.kind === 'recognition')
  const askedProds = prods.filter(i => responses.has(i.item_code))
  const askedRecs = recs.filter(i => responses.has(i.item_code))

  if (prods.length === 0) return askedRecs.length === 0 ? recs[0]?.item_code ?? null : null
  if (askedProds.length === 0) return prods[0].item_code

  const first = responses.get(askedProds[0].item_code)
  if (first === true) {
    const confirm = block === 'upper' && settings.confirmUpperProvisional
      && askedProds.length === 1 && askedRecs.length === 0
    return confirm ? prods[1]?.item_code ?? null : null
  }
  // Wrong or skipped production → one recognition item, if there is one.
  return askedRecs.length === 0 ? recs[0]?.item_code ?? null : null
}

/** What the server asks next, given every answer of this session so far. */
export function nextItem(data: MapData, responses: Responses, settings: AdaptiveSettings = DEFAULT_SETTINGS): NextStep {
  const inBlock = (b: Block) => testClusters(data, b)
  const ratioKnown = (b: Block) => {
    const states = computeClusterStates(data, responses)
    const cs = inBlock(b)
    return cs.length === 0 ? 1 : cs.filter(c => states[c.code].state === 'knows').length / cs.length
  }
  const blocks = blocksWithItems(data)

  for (const [bi, block] of blocks.entries()) {
    if (block === 'middle') {
      const states = computeClusterStates(data, responses)
      const ok = inBlock('base').filter(c => ['knows', 'passive'].includes(states[c.code].state)).length
      if (ok < settings.baseGateMinKnown) return { done: true, reason: 'base_gate' }
    }
    if (block === 'upper' && ratioKnown('middle') < settings.middleGateMinRatio) return { done: true, reason: 'middle_gate' }
    // C1 only for those who know most of the upper block (B2).
    if (block === 'advanced' && ratioKnown('upper') < settings.upperGateMinRatio) return { done: true, reason: 'upper_gate' }
    for (const c of inBlock(block)) {
      if (blocked(data, c.code, responses)) continue
      const code = nextInCluster(data, c.code, block, responses, settings)
      if (code) return { done: false, itemCode: code, clusterCode: c.code, block, part: bi + 1 }
    }
  }
  return { done: true, reason: 'complete' }
}

/** map_settings rows → settings (unknown or malformed keys keep defaults). */
export function settingsFromRows(rows: Array<{ key: string; value: unknown }>): AdaptiveSettings {
  const s = { ...DEFAULT_SETTINGS }
  for (const r of rows) {
    if (r.key === 'base_gate_min_known' && typeof r.value === 'number') s.baseGateMinKnown = r.value
    if (r.key === 'middle_gate_min_ratio' && typeof r.value === 'number') s.middleGateMinRatio = r.value
    if (r.key === 'confirm_upper_provisional' && typeof r.value === 'boolean') s.confirmUpperProvisional = r.value
    if (r.key === 'upper_gate_min_ratio' && typeof r.value === 'number') s.upperGateMinRatio = r.value
  }
  return s
}
