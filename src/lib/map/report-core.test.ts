import { describe, expect, it } from 'vitest'
import { buildReport, clustersCsv, itemsCsv, typedAnswerText } from './report-core'

const clusters = [
  { code: 'G3', name: 'Present Perfect', level: 'B1', check_method: 'test', position: 3 },
  { code: 'G11', name: 'Непряма мова, "reported"', level: 'B1–B2', check_method: 'test', position: 11 },
]
const items = [
  { item_code: 'A7', cluster_code: 'G3', kind: 'production', active: true, position: 1 },
  { item_code: 'B6', cluster_code: 'G3', kind: 'recognition', active: true, position: 2 },
  { item_code: 'A25', cluster_code: 'G11', kind: 'production', active: true, position: 3 },
]
const ftg = (s: string) => ({ mechanic: 'fill_the_gap', blanks: [s] })

const report = buildReport({
  clusters,
  items,
  states: [
    { student_id: 's1', cluster_code: 'G3', state: 'knows', provisional: true, contradiction: false },
    { student_id: 's2', cluster_code: 'G3', state: 'knows', provisional: false, contradiction: true },
    { student_id: 's3', cluster_code: 'G3', state: 'border', provisional: false, contradiction: false },
    { student_id: 's1', cluster_code: 'G11', state: 'fog', provisional: false, contradiction: false },
  ],
  history: [
    { student_id: 's3', scope: 'cluster', code: 'G3', state: 'knows', prev_state: 'border', source: 'tutor' },
    { student_id: 's3', scope: 'cluster', code: 'G3', state: 'knows', prev_state: 'border', source: 'lesson' },
    { student_id: 's1', scope: 'cluster', code: 'G3', state: 'knows', prev_state: null, source: 'test' },
  ],
  responses: [
    { student_id: 's1', item_code: 'A7', cluster_code: 'G3', mechanic_id: 'fill_the_gap', answer_raw: ftg('have never been'), auto_correct: true },
    { student_id: 's2', item_code: 'A7', cluster_code: 'G3', mechanic_id: 'fill_the_gap', answer_raw: ftg('was never'), auto_correct: false },
    { student_id: 's3', item_code: 'A7', cluster_code: 'G3', mechanic_id: 'fill_the_gap', answer_raw: ftg('Was never '), auto_correct: false },
    { student_id: 's4', item_code: 'A7', cluster_code: 'G3', mechanic_id: 'fill_the_gap', answer_raw: ftg('?'), auto_correct: null },
    { student_id: 's1', item_code: 'B6', cluster_code: 'G3', mechanic_id: 'word_choice', answer_raw: { mechanic: 'word_choice', selections: [0] }, auto_correct: false },
    { student_id: 's1', item_code: 'Z9', cluster_code: 'G3', mechanic_id: 'sentence_builder', answer_raw: { text: 'old item' }, auto_correct: false },
  ],
})

describe('coordinator report', () => {
  it('counts states, provisional share, contradictions, tutor disagreement', () => {
    const g3 = report.clusters.find(c => c.code === 'G3')!
    expect(g3).toMatchObject({ students: 3, knows: 2, border: 1, provisional: 1, contradictions: 1, tutorDisagree: 1 })
    expect(g3.provisionalShare).toBe(0.5)
    expect(report.clusters.find(c => c.code === 'G11')!.provisionalShare).toBeNull()
  })

  it('per item: correct / wrong / skipped and typed wrong answers grouped', () => {
    const a7 = report.items.find(i => i.itemCode === 'A7')!
    expect(a7).toMatchObject({ answers: 4, correct: 1, wrong: 2, skipped: 1 })
    expect(a7.wrongTyped).toEqual([{ text: 'was never', count: 2 }])
    // Recognition answers have no typed text.
    expect(report.items.find(i => i.itemCode === 'B6')!.wrongTyped).toEqual([])
    // A code no longer in the bank is still reported, marked inactive.
    expect(report.items.find(i => i.itemCode === 'Z9')).toMatchObject({ active: false, wrong: 1 })
  })

  it('needs_review = distinct typed wrong answers in the cluster', () => {
    expect(report.clusters.find(c => c.code === 'G3')!.needsReview).toBe(2) // "was never" + "old item"
  })

  it('typed text per mechanic', () => {
    expect(typedAnswerText('fill_the_gap', { blanks: ['was cooking', 'went'] })).toBe('was cooking | went')
    expect(typedAnswerText('fill_the_gap', { blanks: ['', null] })).toBeNull()
    expect(typedAnswerText('correct_the_mistake', { text: ' I saw it. ' })).toBe('I saw it.')
    expect(typedAnswerText('word_choice', { selections: [1] })).toBeNull()
  })

  it('CSV: BOM, header, quoting', () => {
    const csv = clustersCsv(report.clusters)
    expect(csv.startsWith('﻿cluster,name,')).toBe(true)
    expect(csv).toContain('"Непряма мова, ""reported"""')
    expect(itemsCsv(report.items)).toContain('was never ×2')
  })
})
