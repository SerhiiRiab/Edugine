// Coordinator report (stage 5c): per cluster and per item, from the student
// map tables and item_responses. Pure (tested in report-core.test.ts); the
// database reads are in report.ts. Decides where the item bank needs to grow:
// many «попередньо» → too few items; contradictions → an item that misleads;
// typed answers marked wrong → maybe a correct variant the grader misses.

import { normalizeAnswer } from '@/lib/self-test/grading'
import type { MapState } from './engine'

export interface ReportCluster { code: string; name: string; level: string; check_method: string; position: number }
export interface ReportItem { item_code: string; cluster_code: string; kind: string; active: boolean; position: number }
export interface ReportClusterState { student_id: string; cluster_code: string; state: string; provisional: boolean; contradiction: boolean }
export interface ReportHistory { student_id: string; scope: string; code: string; state: string; prev_state: string | null; source: string }
export interface ReportResponse { student_id: string; item_code: string | null; cluster_code: string | null; mechanic_id: string | null; answer_raw: unknown; auto_correct: boolean | null }

export interface ClusterReportRow {
  code: string
  name: string
  level: string
  students: number
  knows: number
  passive: number
  border: number
  fog: number
  fading: number
  /** share of knows + passive decided by one item («попередньо»), 0–1; null if none */
  provisionalShare: number | null
  provisional: number
  contradictions: number
  /** students whose state a tutor / lesson changed against the test */
  tutorDisagree: number
  /** students whose topic state live lesson exercises changed (plan stage 8) */
  fromPractice: number
  answers: number
  correct: number
  wrong: number
  skipped: number
  /** distinct typed answers marked wrong (to check for missed variants) */
  needsReview: number
}

export interface WrongAnswer { text: string; count: number }

export interface ItemReportRow {
  itemCode: string
  clusterCode: string
  kind: string
  active: boolean
  mechanics: string[]
  answers: number
  correct: number
  wrong: number
  skipped: number
  /** typed wrong answers, most frequent first */
  wrongTyped: WrongAnswer[]
}

const TYPED = new Set(['fill_the_gap', 'correct_the_mistake', 'sentence_builder', 'translate_it', 'label_it', 'complete_chat', 'word_formation', 'rephrase'])

/** The text a student typed, for the typed mechanics; null otherwise. */
export function typedAnswerText(mechanic: string | null, raw: unknown): string | null {
  if (!mechanic || !TYPED.has(mechanic) || !raw || typeof raw !== 'object') return null
  const r = raw as { blanks?: unknown; text?: unknown }
  if (mechanic === 'fill_the_gap') {
    if (!Array.isArray(r.blanks)) return null
    const parts = r.blanks.map(b => (typeof b === 'string' ? b.trim() : ''))
    return parts.some(Boolean) ? parts.join(' | ') : null
  }
  return typeof r.text === 'string' && r.text.trim() ? r.text.trim() : null
}

export function buildReport(input: {
  clusters: ReportCluster[]
  items: ReportItem[]
  states: ReportClusterState[]
  history: ReportHistory[]
  responses: ReportResponse[]
}): { clusters: ClusterReportRow[]; items: ItemReportRow[] } {
  const itemRows = new Map<string, ItemReportRow & { wrongMap: Map<string, WrongAnswer> }>()
  for (const it of [...input.items].sort((a, b) => a.position - b.position)) {
    itemRows.set(it.item_code, {
      itemCode: it.item_code, clusterCode: it.cluster_code, kind: it.kind, active: it.active,
      mechanics: [], answers: 0, correct: 0, wrong: 0, skipped: 0, wrongTyped: [], wrongMap: new Map(),
    })
  }

  for (const r of input.responses) {
    if (!r.item_code) continue
    let row = itemRows.get(r.item_code)
    if (!row) {
      // An answer to a code that's no longer in the bank: still reported.
      row = {
        itemCode: r.item_code, clusterCode: r.cluster_code ?? '', kind: '', active: false,
        mechanics: [], answers: 0, correct: 0, wrong: 0, skipped: 0, wrongTyped: [], wrongMap: new Map(),
      }
      itemRows.set(r.item_code, row)
    }
    if (r.mechanic_id && !row.mechanics.includes(r.mechanic_id)) row.mechanics.push(r.mechanic_id)
    row.answers++
    if (r.auto_correct === true) row.correct++
    else if (r.auto_correct === null) row.skipped++
    else {
      row.wrong++
      const text = typedAnswerText(r.mechanic_id, r.answer_raw)
      if (text) {
        const key = normalizeAnswer(text)
        const w = row.wrongMap.get(key)
        if (w) w.count++
        else row.wrongMap.set(key, { text, count: 1 })
      }
    }
  }

  const items: ItemReportRow[] = [...itemRows.values()].map(({ wrongMap, ...row }) => ({
    ...row,
    wrongTyped: [...wrongMap.values()].sort((a, b) => b.count - a.count || a.text.localeCompare(b.text)),
  }))

  const clusters: ClusterReportRow[] = [...input.clusters].sort((a, b) => a.position - b.position).map(c => {
    const st = input.states.filter(s => s.cluster_code === c.code)
    const count = (s: MapState) => st.filter(x => x.state === s).length
    const knownish = st.filter(x => x.state === 'knows' || x.state === 'passive')
    const provisional = knownish.filter(x => x.provisional).length
    const its = items.filter(i => i.clusterCode === c.code)
    const disagree = new Set(
      input.history
        .filter(h => h.scope === 'cluster' && h.code === c.code && (h.source === 'lesson' || h.source === 'tutor')
          && h.prev_state !== null && h.prev_state !== h.state)
        .map(h => h.student_id),
    )
    return {
      code: c.code,
      name: c.name,
      level: c.level,
      students: st.length,
      knows: count('knows'),
      passive: count('passive'),
      border: count('border'),
      fog: count('fog'),
      fading: count('fading'),
      provisional,
      provisionalShare: knownish.length ? provisional / knownish.length : null,
      contradictions: st.filter(x => x.contradiction).length,
      tutorDisagree: disagree.size,
      fromPractice: new Set(input.history
        .filter(h => h.scope === 'cluster' && h.code === c.code && h.source === 'practice')
        .map(h => h.student_id)).size,
      answers: its.reduce((n, i) => n + i.answers, 0),
      correct: its.reduce((n, i) => n + i.correct, 0),
      wrong: its.reduce((n, i) => n + i.wrong, 0),
      skipped: its.reduce((n, i) => n + i.skipped, 0),
      needsReview: its.reduce((n, i) => n + i.wrongTyped.length, 0),
    }
  })

  return { clusters, items }
}
