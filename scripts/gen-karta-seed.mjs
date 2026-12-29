// Generates the seed part of the competency-map migration from docs/karta/.
//   node scripts/gen-karta-seed.mjs > /tmp/seed.sql
// Sources: nodes.csv, node_edges.csv, bank.md (item kinds) and the cluster
// table below (copied from spec.md «Кластери» + blocks from adaptive.md).
// Item codes: A…, B… (sets A and B), C… (set C, the C1 block, 119),
// D… (set D, the «Перевірити» mini-test, 124).
// Fails loudly if the files disagree (unknown cluster, item without a node…).

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'karta')

// code, name, level, firm_after, soft_after, check, block
const CLUSTERS = [
  ['G1', 'Теперішні часи: Simple / Continuous, дієслова стану', 'A2–B1', '', '', 'test', 'base'],
  ['G2', 'Минуле: Past Simple / Continuous, used to', 'B1', '', 'G1', 'test', 'base'],
  ['G3', 'Present Perfect: досвід, результат, for / since', 'B1', '', 'G2', 'test', 'base'],
  ['G4', 'Present Perfect Continuous проти Simple', 'B1–B2', 'G3', '', 'test', 'upper'],
  ['G5', 'Past Perfect', 'B1–B2', 'G2', 'G3', 'test', 'upper'],
  ['G6', 'Майбутнє: will / going to / Present Continuous', 'B1', '', 'G1', 'test', 'base'],
  ['G7', 'Умовні 1 і 2 типу', 'B1', 'G2', 'G1', 'test', 'middle'],
  ['G8', 'Умовні 3 типу, змішані, wish', 'B2', 'G7,G5', '', 'test', 'upper'],
  ['G9', 'Пасив', 'B1–B2', 'G2', 'G3', 'test', 'middle'],
  ['G10', "Модальні: обов'язок, можливість, припущення", 'A2–B2', '', 'G3', 'test', 'middle'],
  ['G11', 'Непряма мова', 'B1–B2', 'G2', 'G5', 'test', 'upper'],
  ['G12', 'Відносні: who / which / that / whose', 'B1–B2', '', '', 'test', 'middle'],
  ['G13', 'Герундій та інфінітив', 'B1–B2', '', '', 'test', 'middle'],
  ['G14', 'Порівняння і кількість', 'A2–B1', '', '', 'test', 'base'],
  // 116: A2 topics the lessons train; not in the adaptive test until it has items for them.
  ['G15', 'Іменники: артиклі, злічувані, some / any', 'A2', '', '', 'test', null],
  ['G16', 'Прийменники місця й часу', 'A2', '', '', 'test', null],
  // C1–C2 (2026-12-19, owner: «зроби карту вмінь»): drafted by Claude, a C1–C2
  // methodologist reviews (docs/karta/plan-levels-c1-c2.md). 119: the C1 clusters the test can
  // check (items C1–C13 in bank.md) form the 4th block 'advanced'; C2 stays block NULL.
  ['G17', 'Емфаза: інверсія, cleft', 'C1', '', 'G12', 'test', 'advanced'],
  ['G18', 'Безособовий пасив і обережні твердження', 'C1', 'G9', 'G11', 'test', 'advanced'],
  ['G19', 'Модальні в минулому і складні умовні', 'C1', 'G8,G10', '', 'test', 'advanced'],
  ['G20', 'Стилістична граматика: subjunctive, еліпсис, інверсія', 'C2', 'G17', 'G19', 'test', null],
  ['L1', "Робота і кар'єра", 'B1', '', '', 'test', 'middle'],
  ['L2', 'Побут, подорожі, послуги', 'A2–B1', '', '', 'test', 'base'],
  ['L3', 'Колокації make / do / take / have', 'B1', '', '', 'test', 'middle'],
  ['L4', 'Фразові дієслова побуту', 'B1', '', '', 'test', 'middle'],
  ['L5', 'Словотвір', 'B1–B2', '', '', 'test', 'upper'],
  ['L6', "Зв'язки: although, despite, however, so that", 'B1–B2', '', '', 'test', 'middle'],
  ['L7', 'Регістр і колокації', 'C1', '', 'L3,L5', 'test', 'advanced'],
  ['L8', 'Професійна лексика: фінанси, стратегія, управління', 'C1', '', 'L1,L10', 'test', 'advanced'],
  ['L9', 'Ідіоматика і відтінки значень', 'C2', 'L7', '', 'test', null],
  // Business English B1–B2 (128, owner approved 2026-12-20): shown to everyone, not in
  // the adaptive test (block NULL); set D items for L10 / L11 come later.
  ['L10', 'Ділова лексика: компанія, маркетинг, продажі, гроші, команда', 'A2–B2', '', 'L1', 'test', null],
  ['L11', 'Переговори: мова угоди', 'B2', '', 'G7', 'test', null],
  ['F1', 'Розповісти про досвід і події', 'B1', '', 'G2,G3', 'speaking', null],
  ['F2', 'Думка, згода, заперечення', 'B1', '', '', 'speaking', null],
  ['F3', 'Порівняти варіанти й обрати', 'B1', '', 'G14', 'speaking', null],
  ['F4', 'Пояснити проблему, поскаржитися, попросити', 'B1–B2', '', 'G10', 'speaking', null],
  ['F5', 'Гіпотетичне', 'B1–B2', 'G7', 'G8', 'speaking', null],
  ['F6', 'Підтримати розмову: реакції, перепитування', 'A2', '', '', 'speaking', null],
  ['F7', 'Презентувати й пояснювати дані', 'C1', '', 'F2,G14', 'speaking', null],
  ['F8', 'Переконувати й домовлятися', 'C1', 'F2', 'G19,F11', 'speaking', null],
  ['F9', 'Наради і складні розмови', 'C1', '', 'F4,F6', 'speaking', null],
  ['F10', 'Мовлення C2: риторика і гнучкий регістр', 'C2', 'F8', 'F9', 'speaking', null],
  ['F11', 'Ділова розмова: про себе й роботу, дзвінки, наради, співбесіда', 'A2–B2', '', 'L10,L11', 'speaking', null],
  ['W1', 'Ділове письмо: листи, звіти, пропозиції', 'C1', '', 'L7,W2', 'speaking', null],
  ['W2', 'Ділові листи: прохання, скарга, лист після зустрічі', 'B1–B2', '', '', 'speaking', null],
  ['R1', 'Читання: суть, деталь, висновок', 'B1', '', '', 'test', 'middle'],
  ['R2', 'Читання C1: підтекст, тон, аргументація', 'C1', 'R1', '', 'test', 'advanced'],
  ['R3', 'Читання C2: складні й художні тексти', 'C2', 'R2', '', 'test', null],
]

function parseCsv(text) {
  const rows = []
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    const cells = []
    let cur = '', quoted = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++ }
        else if (ch === '"') quoted = false
        else cur += ch
      } else if (ch === '"') quoted = true
      else if (ch === ',') { cells.push(cur); cur = '' }
      else cur += ch
    }
    cells.push(cur)
    rows.push(cells)
  }
  const [head, ...body] = rows
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])))
}

const q = s => (s === null || s === undefined || s === '') ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`
const fail = msg => { console.error(`gen-karta-seed: ${msg}`); process.exit(1) }

const clusterCodes = new Set(CLUSTERS.map(c => c[0]))
const nodes = parseCsv(readFileSync(join(dir, 'nodes.csv'), 'utf8'))
const nodeEdges = parseCsv(readFileSync(join(dir, 'node_edges.csv'), 'utf8'))
const nodeByCode = new Map(nodes.map(n => [n.code, n]))

for (const n of nodes) if (!clusterCodes.has(n.cluster_code)) fail(`node ${n.code}: unknown cluster ${n.cluster_code}`)
for (const e of nodeEdges) {
  if (!nodeByCode.has(e.from_code) || !nodeByCode.has(e.to_code)) fail(`edge ${e.from_code}→${e.to_code}: unknown node`)
  if (e.kind !== 'firm' && e.kind !== 'soft') fail(`edge ${e.from_code}→${e.to_code}: kind ${e.kind}`)
}

// item → node, from nodes.csv evidence ("A7;B6", "speaking:N" is not an item)
const itemNode = new Map()
for (const n of nodes) {
  for (const raw of n.evidence.split(';').map(s => s.trim()).filter(Boolean)) {
    if (raw.startsWith('speaking')) continue
    if (itemNode.has(raw)) fail(`item ${raw} is evidence for two nodes`)
    itemNode.set(raw, n.code)
  }
}

// item kind (production / recognition) and order, from bank.md headings
const bank = readFileSync(join(dir, 'bank.md'), 'utf8').split(/\r?\n/)
const items = []
let kind = null
let inBank = false
for (const line of bank) {
  if (line.startsWith('## Урок')) inBank = true
  else if (line.startsWith('## ')) inBank = false
  if (!inBank) continue
  if (/^#{3}\s/.test(line) || /\((П|В)\)[^`]*:\s*$/.test(line)) kind = line.includes('(П)') ? 'production' : line.includes('(В)') ? 'recognition' : null
  const m = line.match(/\{([ABCD]\d+)\s+([A-Z]\d+)\}\s*$/)
  if (!m) continue
  const [, code, cluster] = m
  if (items.some(i => i.code === code)) continue // A30: two statements, one item
  if (!kind) fail(`item ${code}: no П/В marker above it in bank.md`)
  const node = itemNode.get(code)
  if (!node) fail(`item ${code}: no node lists it in nodes.csv evidence`)
  if (nodeByCode.get(node).cluster_code !== cluster) fail(`item ${code}: cluster ${cluster} ≠ node ${node}`)
  items.push({ code, cluster, node, kind, position: items.length + 1 })
}
for (const code of itemNode.keys()) if (!items.some(i => i.code === code)) fail(`nodes.csv names ${code}, bank.md doesn't`)

const out = []
out.push(`-- Generated by scripts/gen-karta-seed.mjs from docs/karta/ — ${CLUSTERS.length} clusters, ${nodes.length} nodes, ${nodeEdges.length} node edges, ${items.length} items.`)

out.push('\nINSERT INTO map_clusters (code, name, level, check_method, block, position) VALUES')
out.push(CLUSTERS.map((c, i) => `  (${q(c[0])}, ${q(c[1])}, ${q(c[2])}, ${q(c[5])}, ${q(c[6])}, ${i + 1})`).join(',\n'))
out.push('ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, level = EXCLUDED.level,\n  check_method = EXCLUDED.check_method, block = EXCLUDED.block, position = EXCLUDED.position;')

const clusterEdges = []
for (const c of CLUSTERS) {
  for (const f of c[3].split(',').filter(Boolean)) clusterEdges.push([f, c[0], 'firm'])
  for (const s of c[4].split(',').filter(Boolean)) clusterEdges.push([s, c[0], 'soft'])
}
for (const [f, t] of clusterEdges) if (!clusterCodes.has(f)) fail(`cluster edge ${f}→${t}: unknown cluster`)
out.push('\nINSERT INTO map_cluster_edges (from_code, to_code, kind) VALUES')
out.push(clusterEdges.map(e => `  (${q(e[0])}, ${q(e[1])}, ${q(e[2])})`).join(',\n'))
out.push('ON CONFLICT (from_code, to_code) DO UPDATE SET kind = EXCLUDED.kind;')

out.push('\nINSERT INTO map_nodes (code, cluster_code, type, level, can_do, position) VALUES')
out.push(nodes.map((n, i) => `  (${q(n.code)}, ${q(n.cluster_code)}, ${q(n.type)}, ${q(n.level)}, ${q(n.can_do)}, ${i + 1})`).join(',\n'))
out.push('ON CONFLICT (code) DO UPDATE SET cluster_code = EXCLUDED.cluster_code, type = EXCLUDED.type,\n  level = EXCLUDED.level, can_do = EXCLUDED.can_do, position = EXCLUDED.position;')

out.push('\nINSERT INTO map_node_edges (from_code, to_code, kind) VALUES')
out.push(nodeEdges.map(e => `  (${q(e.from_code)}, ${q(e.to_code)}, ${q(e.kind)})`).join(',\n'))
out.push('ON CONFLICT (from_code, to_code) DO UPDATE SET kind = EXCLUDED.kind;')

out.push('\nINSERT INTO map_items (item_code, cluster_code, node_code, kind, position) VALUES')
out.push(items.map(i => `  (${q(i.code)}, ${q(i.cluster)}, ${q(i.node)}, ${q(i.kind)}, ${i.position})`).join(',\n'))
out.push('ON CONFLICT (item_code) DO UPDATE SET cluster_code = EXCLUDED.cluster_code, node_code = EXCLUDED.node_code,\n  kind = EXCLUDED.kind, position = EXCLUDED.position;')

console.log(out.join('\n'))
