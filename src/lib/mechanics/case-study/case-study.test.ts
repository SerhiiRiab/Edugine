import { describe, expect, it } from 'vitest'
import {
  caseStudyLine, caseStudyProblems, finishCase, initCaseState, noteOf, openNextStage,
  parseCaseStudyLine, readCaseStudy, setSpotlight, spotlightNote, studentStage,
  validateCaseStudyItem, withNote, writersOf,
} from './core'

const CASE = 'case: The Late Launch | A software company has promised a new app by 1 June. | fact: 3 weeks behind | fact: Budget €40,000 | role: You are the project team.'
const S1 = 'Understand the problem | What exactly went wrong? List the causes. | phrases: The main issue is…; It seems that… | tip: Push for causes, not blame.'
const S2 = 'stage: Decide | Choose one option and explain why. | phrases: We should…'

describe('Case Study lines', () => {
  it('parses the case with facts and role', () => {
    expect(parseCaseStudyLine(CASE)).toEqual({
      kind: 'case', title: 'The Late Launch',
      situation: 'A software company has promised a new app by 1 June.',
      facts: ['3 weeks behind', 'Budget €40,000'], role: 'You are the project team.',
    })
  })
  it('parses stages, with or without the stage: prefix', () => {
    expect(parseCaseStudyLine(S1)).toEqual({
      kind: 'stage', title: 'Understand the problem', task: 'What exactly went wrong? List the causes.',
      phrases: ['The main issue is…', 'It seems that…'], tip: 'Push for causes, not blame.',
    })
    expect(parseCaseStudyLine(S2)).toEqual({ kind: 'stage', title: 'Decide', task: 'Choose one option and explain why.', phrases: ['We should…'] })
  })
  it('refuses a stage without a task and a case without a situation', () => {
    expect(parseCaseStudyLine('Only a title')).toBeNull()
    expect(parseCaseStudyLine('case: Title')).toBeNull()
  })
  it('round-trips through caseStudyLine', () => {
    for (const l of [CASE, S1, S2]) {
      const item = parseCaseStudyLine(l)!
      expect(parseCaseStudyLine(caseStudyLine(item))).toEqual(item)
    }
  })
  it('checks lengths', () => {
    expect(validateCaseStudyItem({ kind: 'stage', title: 'x'.repeat(81), task: 't' })).toBe(false)
    expect(validateCaseStudyItem({ kind: 'case', title: 'T', situation: 's', facts: Array(9).fill('f') })).toBe(false)
  })
})

describe('Case Study as a whole', () => {
  const items = [CASE, S1, S2].map(l => parseCaseStudyLine(l)!)
  it('accepts one case first and 2–6 stages', () => {
    expect(caseStudyProblems(items)).toEqual([])
    expect(readCaseStudy(items).stages).toHaveLength(2)
  })
  it('refuses no case, a case not first, two cases, one stage', () => {
    expect(caseStudyProblems(items.slice(1))[0]).toMatch(/exactly one case/)
    expect(caseStudyProblems([items[1], items[0], items[2]])[0]).toMatch(/must come first/)
    expect(caseStudyProblems([items[0], items[0], items[1], items[2]])[0]).toMatch(/exactly one case/)
    expect(caseStudyProblems(items.slice(0, 2))[0]).toMatch(/2–6 stages/)
  })
  it('never gives students the teacher tip', () => {
    expect(studentStage(items[1] as never)).not.toHaveProperty('tip')
  })
})

describe('Case Study live state', () => {
  it('opens stages one by one, never past the last', () => {
    let s = initCaseState()
    expect(s.open).toBe(1)
    s = openNextStage(s, 2)
    expect(s.open).toBe(2)
    expect(openNextStage(s, 2)).toBe(s)
  })
  it('keeps notes only for open stages and before the end', () => {
    let s = withNote(initCaseState(), 'p1', 'Sam', 0, 'Too few testers')
    expect(noteOf(s, 'p1', 0)).toBe('Too few testers')
    expect(s.names.p1).toBe('Sam')
    expect(withNote(s, 'p1', 'Sam', 1, 'locked')).toBe(s)
    s = withNote(s, 'p1', 'Sam', 0, '   ')
    expect(noteOf(s, 'p1', 0)).toBe('')
    const done = finishCase(s)
    expect(withNote(done, 'p1', 'Sam', 0, 'late')).toBe(done)
  })
  it('cuts long notes', () => {
    expect(noteOf(withNote(initCaseState(), 'p', 'A', 0, 'x'.repeat(700)), 'p', 0)).toHaveLength(600)
  })
  it('spotlights a note that exists, and clears it on the next stage', () => {
    let s = withNote(initCaseState(), 'p1', 'Sam', 0, 'Budget is the issue')
    s = withNote(s, 'p2', 'Kim', 0, '')
    expect(writersOf(s, 0)).toEqual(['p1'])
    expect(setSpotlight(s, 'p2', 0)).toBe(s)
    s = setSpotlight(s, 'p1', 0)
    expect(spotlightNote(s)).toEqual({ name: 'Sam', stage: 0, text: 'Budget is the issue' })
    expect(openNextStage(s, 3).spotlight).toBeNull()
    expect(setSpotlight(s, null, 0).spotlight).toBeNull()
  })
})
