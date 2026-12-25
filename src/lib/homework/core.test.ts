import { describe, expect, it } from 'vitest'
import { correctText, dueFromInput, givenText, homeworkState, isOverdue, promptText, scorePercent } from './core'

describe('homework rules', () => {
  it('state and score', () => {
    expect(homeworkState(null)).toBe('new')
    expect(homeworkState({ status: 'active' })).toBe('started')
    expect(homeworkState({ status: 'finished' })).toBe('done')
    expect(scorePercent(7, 9)).toBe(78)
    expect(scorePercent(0, 0)).toBeNull()
  })
  it('due date from a date input', () => {
    const now = Date.parse('2026-12-24T10:00:00Z')
    expect(dueFromInput('', now)).toBeNull()
    expect(dueFromInput('2026-12-28', now)).toBe('2026-12-28T21:00:00.000Z')
    expect(dueFromInput('28.12.2026', now)).toBe('invalid')
    expect(dueFromInput('2020-01-01', now)).toBe('invalid')
    expect(isOverdue('2026-12-23T21:00:00Z', 'started', now)).toBe(true)
    expect(isOverdue('2026-12-23T21:00:00Z', 'done', now)).toBe(false)
  })
  it('review texts', () => {
    const ftg = { sentence: 'I ___ from Kyiv.', blanks: [{ answer: "am/'m" }] }
    expect(promptText('fill_the_gap', ftg)).toBe('I … from Kyiv.')
    expect(correctText('fill_the_gap', ftg)).toBe("am / 'm")
    expect(givenText({ mechanic: 'fill_the_gap', blanks: ['is'] }, ftg)).toBe('is')
    const wc = { sentence: 'She ___ tea.', blanks: [{ options: ['like', 'likes'], correctIndex: 1 }] }
    expect(correctText('word_choice', wc)).toBe('likes')
    expect(givenText({ mechanic: 'word_choice', selections: [0] }, wc)).toBe('like')
    const ftm = { incorrect: 'She go to school.', correct: 'She goes to school.' }
    expect(correctText('find_the_mistake', ftm)).toBe('go → She goes to school.')
    expect(givenText({ mechanic: 'find_the_mistake', word: 0 }, ftm)).toBe('She')
    expect(correctText('true_false', { statement: 'x', isTrue: false })).toBe('False')
  })
})

import { autoHomeworkToCreate } from './core'

describe('autoHomeworkToCreate', () => {
  const hw = [{ id: 'H1', homework_for: 'L1', created_at: '2026-12-20T00:00:00Z' }, { id: 'H2', homework_for: 'L2', created_at: '2026-12-20T00:00:00Z' }]
  it('gives the homework of a lesson the student was in, from its host', () => {
    const r = [{ lesson_id: 'L1', host_id: 'T2', recorded_at: '2026-12-22T10:00:00Z' }, { lesson_id: 'L1', host_id: 'T1', recorded_at: '2026-12-21T10:00:00Z' }]
    expect(autoHomeworkToCreate(r, hw, new Set())).toEqual([{ lesson_id: 'H1', created_by: 'T1' }])
  })
  it('skips homework given before (also removed) and lessons from before the homework existed', () => {
    const r = [{ lesson_id: 'L1', host_id: 'T1', recorded_at: '2026-12-22T10:00:00Z' }, { lesson_id: 'L2', host_id: 'T1', recorded_at: '2026-12-01T10:00:00Z' }]
    expect(autoHomeworkToCreate(r, hw, new Set(['H1']))).toEqual([])
  })
})
