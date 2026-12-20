import { describe, expect, it } from 'vitest'
import { applyPractice, canCarryMapCode, checkActivityMapCode, kyivDay, practiceOutcome, type PracticeEvidence } from './practice'

const ev = (kind: 'production' | 'recognition', outcome: 'success' | 'struggle' | 'neutral', answeredAt: string, sessionId = answeredAt): PracticeEvidence =>
  ({ kind, outcome, answeredAt, sessionId })

describe('practiceOutcome', () => {
  it('80 % and up is a success, under 50 % a struggle, between neutral', () => {
    expect(practiceOutcome(8, 2, 10)?.outcome).toBe('success')
    expect(practiceOutcome(4, 1, 5)?.outcome).toBe('success')
    expect(practiceOutcome(7, 3, 10)?.outcome).toBe('neutral')
    expect(practiceOutcome(5, 5, 10)?.outcome).toBe('neutral')
    expect(practiceOutcome(4, 6, 10)?.outcome).toBe('struggle')
  })
  it('needs at least 3 answers and a correct count', () => {
    expect(practiceOutcome(2, 0, 2)).toBeNull()
    expect(practiceOutcome(null, 3, 6)).toBeNull()
    expect(practiceOutcome(3, null, null)).toBeNull()
  })
  it('takes correct + incorrect when total is missing, and caps correct at total', () => {
    expect(practiceOutcome(3, 1, null)).toEqual({ outcome: 'neutral', correct: 3, total: 4 })
    expect(practiceOutcome(12, 0, 10)).toEqual({ outcome: 'success', correct: 10, total: 10 })
  })
})

describe('canCarryMapCode', () => {
  it('only scored mechanics', () => {
    expect(canCarryMapCode('fill_the_gap')).toBe(true)
    expect(canCarryMapCode('swipe_battle')).toBe(true)
    expect(canCarryMapCode('talk_time')).toBe(false)
    expect(canCarryMapCode('roleplay_quest')).toBe(false)
  })
})

describe('kyivDay', () => {
  it('uses Kyiv time, not UTC', () => {
    expect(kyivDay('2026-12-20T22:30:00Z')).toBe('2026-12-21')
    expect(kyivDay('2026-12-20T20:30:00Z')).toBe('2026-12-20')
  })
})

describe('applyPractice', () => {
  it('two production successes on different days → knows', () => {
    const e = [ev('production', 'success', '2026-12-10T10:00:00Z'), ev('production', 'success', '2026-12-12T10:00:00Z')]
    expect(applyPractice('fog', null, e)).toBe('knows')
    expect(applyPractice('border', null, e)).toBe('knows')
    expect(applyPractice('passive', null, e)).toBe('knows')
  })
  it('two production successes the same day are one day → only passive', () => {
    const e = [ev('production', 'success', '2026-12-10T10:00:00Z'), ev('production', 'success', '2026-12-10T15:00:00Z')]
    expect(applyPractice('fog', null, e)).toBe('passive')
    expect(applyPractice('passive', null, e)).toBe('passive')
  })
  it('recognition successes never make knows', () => {
    const e = [ev('recognition', 'success', '2026-12-10T10:00:00Z'), ev('recognition', 'success', '2026-12-12T10:00:00Z')]
    expect(applyPractice('fog', null, e)).toBe('passive')
    expect(applyPractice('border', null, e)).toBe('passive')
    expect(applyPractice('passive', null, e)).toBe('passive')
  })
  it('fading comes back with one production success', () => {
    expect(applyPractice('fading', null, [ev('production', 'success', '2026-12-10T10:00:00Z')])).toBe('knows')
    expect(applyPractice('fading', null, [ev('recognition', 'success', '2026-12-10T10:00:00Z')])).toBe('fading')
  })
  it('knows → fading only after two struggles in a row in different lessons', () => {
    const one = [ev('production', 'struggle', '2026-12-10T10:00:00Z')]
    expect(applyPractice('knows', null, one)).toBe('knows')
    const sameLesson = [ev('production', 'struggle', '2026-12-10T10:00:00Z', 's1'), ev('recognition', 'struggle', '2026-12-10T10:10:00Z', 's1')]
    expect(applyPractice('knows', null, sameLesson)).toBe('knows')
    const two = [ev('production', 'struggle', '2026-12-10T10:00:00Z', 's1'), ev('recognition', 'struggle', '2026-12-12T10:00:00Z', 's2')]
    expect(applyPractice('knows', null, two)).toBe('fading')
  })
  it('a success between the struggles keeps knows; neutral ones are skipped', () => {
    const e = [
      ev('production', 'struggle', '2026-12-10T10:00:00Z', 's1'),
      ev('production', 'success', '2026-12-11T10:00:00Z', 's2'),
      ev('production', 'struggle', '2026-12-12T10:00:00Z', 's3'),
    ]
    expect(applyPractice('knows', null, e)).toBe('knows')
    const withNeutral = [
      ev('production', 'struggle', '2026-12-10T10:00:00Z', 's1'),
      ev('production', 'neutral', '2026-12-11T10:00:00Z', 's2'),
      ev('production', 'struggle', '2026-12-12T10:00:00Z', 's3'),
    ]
    expect(applyPractice('knows', null, withNeutral)).toBe('fading')
  })
  it('one struggle: fog → border; border, passive stay', () => {
    const e = [ev('production', 'struggle', '2026-12-10T10:00:00Z')]
    expect(applyPractice('fog', null, e)).toBe('border')
    expect(applyPractice('border', null, e)).toBe('border')
    expect(applyPractice('passive', null, e)).toBe('passive')
  })
  it('only evidence after `since` counts (a later test wins)', () => {
    const e = [ev('production', 'success', '2026-12-10T10:00:00Z'), ev('production', 'success', '2026-12-12T10:00:00Z')]
    expect(applyPractice('border', '2026-12-11T00:00:00Z', e)).toBe('passive')
    expect(applyPractice('border', '2026-12-13T00:00:00Z', e)).toBe('border')
  })
  it('upgrades: false only lowers', () => {
    const good = [ev('production', 'success', '2026-12-10T10:00:00Z'), ev('production', 'success', '2026-12-12T10:00:00Z')]
    expect(applyPractice('fog', null, good, { upgrades: false })).toBe('fog')
    expect(applyPractice('fading', null, good, { upgrades: false })).toBe('fading')
    const bad = [ev('production', 'struggle', '2026-12-10T10:00:00Z', 's1'), ev('production', 'struggle', '2026-12-12T10:00:00Z', 's2')]
    expect(applyPractice('knows', null, bad, { upgrades: false })).toBe('fading')
    expect(applyPractice('fog', null, bad, { upgrades: false })).toBe('border')
  })
})

describe('checkActivityMapCode', () => {
  const known = new Set(['G11', 'G11.3', 'F2', 'W1.1'])
  it('cleans and accepts a skill or a topic', () => {
    expect(checkActivityMapCode(' g11.3 ', 'fill_the_gap', known)).toEqual({ code: 'G11.3' })
    expect(checkActivityMapCode('karta:G11', 'word_choice', known)).toEqual({ code: 'G11' })
    expect(checkActivityMapCode('', 'fill_the_gap', known)).toEqual({ code: null })
    expect(checkActivityMapCode(null, 'talk_time', known)).toEqual({ code: null })
  })
  it('refuses unknown codes, unscored mechanics, speaking and writing', () => {
    expect(checkActivityMapCode('G99', 'fill_the_gap', known)).toHaveProperty('error')
    expect(checkActivityMapCode('G11', 'talk_time', known)).toHaveProperty('error')
    expect(checkActivityMapCode('F2', 'fill_the_gap', known)).toHaveProperty('error')
    expect(checkActivityMapCode('W1.1', 'fill_the_gap', known)).toHaveProperty('error')
  })
})
