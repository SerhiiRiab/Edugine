import { describe, expect, it } from 'vitest'
import { mistakeActivities, readRetake, retakeCounts, retakePositions } from './attempts'

describe('retakeCounts', () => {
  it('counts the first attempt and a retake on another Kyiv day', () => {
    expect(retakeCounts(null, '2026-12-28T10:00:00Z')).toBe(true)
    expect(retakeCounts('2026-12-27T10:00:00Z', '2026-12-28T10:00:00Z')).toBe(true)
  })
  it('does not count a retake the same Kyiv day', () => {
    expect(retakeCounts('2026-12-28T08:00:00Z', '2026-12-28T20:00:00Z')).toBe(false)
  })
  it('uses Kyiv days, not UTC days', () => {
    // 22:30 UTC on the 27th is already the 28th in Kyiv (UTC+2).
    expect(retakeCounts('2026-12-27T22:30:00Z', '2026-12-28T09:00:00Z')).toBe(false)
  })
})

describe('mistakeActivities', () => {
  it('lists activities with a wrong or skipped item', () => {
    expect(mistakeActivities([
      { position: 0, items: [{ ok: true }, { ok: true }] },
      { position: 1, items: [{ ok: true }, { ok: false }] },
      { position: 3, items: [{ ok: null }] },
    ])).toEqual([1, 3])
  })
})

describe('retakePositions', () => {
  const kinds = [
    { position: 0, kind: 'items' as const },
    { position: 1, kind: 'content' as const },
    { position: 2, kind: 'items' as const },
    { position: 3, kind: 'items' as const },
    { position: 4, kind: 'skip' as const },
  ]
  it('takes all when nothing is chosen', () => {
    expect([...retakePositions(kinds, null)].sort()).toEqual([0, 1, 2, 3, 4])
  })
  it('keeps the text the chosen questions hang on', () => {
    expect([...retakePositions(kinds, [3])].sort()).toEqual([1, 3])
    expect([...retakePositions(kinds, [0])]).toEqual([0])
  })
})

describe('readRetake', () => {
  it('reads what was stored and ignores junk', () => {
    expect(readRetake(null)).toBeNull()
    expect(readRetake({ retake: { activities: [1, 'x', -1], after: '2026-12-28T10:00:00Z' } })).toEqual({ activities: [1], after: '2026-12-28T10:00:00Z', counted: undefined })
    expect(readRetake({ retake: { activities: null, after: null, counted: false } })).toEqual({ activities: null, after: null, counted: false })
  })
})
