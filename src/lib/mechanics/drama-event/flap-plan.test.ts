import { describe, it, expect } from 'vitest'
import { flapSequence, flapDurations } from './flap-plan'

describe('event board flips', () => {
  it('ends on the target after a few rounds, from any start', () => {
    for (let from = -1; from < 8; from++) {
      for (let target = 0; target < 8; target++) {
        const seq = flapSequence(from, target, 8)
        expect(seq[seq.length - 1]).toBe(target)
        expect(seq.length).toBeGreaterThanOrEqual(2 * 8)
        // each flip moves one type on
        seq.forEach((v, k) => expect(v).toBe(((from < 0 ? -1 : from) + k + 1 + 80) % 8))
      }
    }
  })

  it('slows down and fits the spin time', () => {
    const d = flapDurations(28)
    expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(3200, 5)
    for (let k = 1; k < d.length; k++) expect(d[k]).toBeGreaterThanOrEqual(d[k - 1])
  })
})
