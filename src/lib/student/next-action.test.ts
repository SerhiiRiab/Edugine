import { describe, expect, it } from 'vitest'
import { nextAction } from './next-action'

const base = {
  liveLessons: 0,
  result: null,
  tests: [] as { slug: string; state: 'new' | 'in_progress' | 'finished'; answered: number; total: number }[],
  hasMap: true,
  firstStepSkill: 'розповідати про минуле',
  trial: null,
  now: Date.parse('2026-12-24T10:00:00Z'),
}

describe('next action on /student (У2)', () => {
  it('a live lesson wins over everything', () => {
    expect(nextAction({ ...base, liveLessons: 1, result: { viewed: false, answered: false } }).kind).toBe('live')
  })
  it('an unanswered result, then an open test', () => {
    expect(nextAction({ ...base, result: { viewed: false, answered: false } })).toEqual({ kind: 'result', isNew: true })
    expect(nextAction({ ...base, result: { viewed: true, answered: true }, tests: [{ slug: 't', state: 'in_progress', answered: 3, total: 20 }] }).kind).toBe('continue_test')
  })
  it('open homework comes after the result, before tests', () => {
    const homework = [{ id: 'h1', title: 'Travel', dueAt: null, started: false }, { id: 'h2', title: 'Food', dueAt: null, started: true }]
    expect(nextAction({ ...base, homework, tests: [{ slug: 't', state: 'in_progress', answered: 3, total: 20 }] })).toMatchObject({ kind: 'homework', id: 'h1', more: 1 })
    expect(nextAction({ ...base, homework, result: { viewed: false, answered: false } }).kind).toBe('result')
  })
  it('no map: take the test', () => {
    expect(nextAction({ ...base, hasMap: false, tests: [{ slug: 't', state: 'new', answered: 0, total: 20 }] })).toEqual({ kind: 'take_test', slug: 't' })
    expect(nextAction({ ...base, hasMap: false }).kind).toBe('none')
  })
  it('trial: scheduled in the future, waiting, or book one', () => {
    expect(nextAction({ ...base, trial: { status: 'scheduled', scheduledAt: '2026-12-25T10:00:00Z' } }).kind).toBe('trial_scheduled')
    expect(nextAction({ ...base, trial: { status: 'scheduled', scheduledAt: '2026-12-20T10:00:00Z' } }).kind).toBe('trial_waiting')
    expect(nextAction({ ...base, trial: { status: 'new', scheduledAt: null } }).kind).toBe('trial_waiting')
    expect(nextAction(base).kind).toBe('book_trial')
    expect(nextAction({ ...base, trial: { status: 'done', scheduledAt: null } })).toEqual({ kind: 'open_map', skill: 'розповідати про минуле' })
  })
})
