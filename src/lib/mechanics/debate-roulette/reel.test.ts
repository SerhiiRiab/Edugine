import { describe, it, expect } from 'vitest'
import { reelFaceCount, reelRotationFor } from './HostComponent'

// Which topic sits in the window after rotating the reel by R degrees
function topicAt(R: number, N: number) {
  const M = reelFaceCount(N)
  const step = 360 / M
  const face = Math.round((((R % 360) + 360) % 360) / step) % M
  return face % N
}

describe('topic reel', () => {
  it('has a round reel with whole rounds of topics', () => {
    for (const N of [1, 2, 3, 4, 5, 6, 7, 10, 13, 20]) {
      const M = reelFaceCount(N)
      expect(M).toBeGreaterThanOrEqual(12)
      expect(M % N).toBe(0)
    }
  })

  it('lands on the chosen topic after several turns, spin after spin', () => {
    for (const N of [1, 3, 4, 6, 7, 10, 15]) {
      let R = 0
      for (let k = 0; k < 40; k++) {
        const target = (k * 7 + 3) % N
        const next = reelRotationFor(R, target, N)
        expect(next - R).toBeGreaterThan(4 * 360)
        expect(topicAt(next, N)).toBe(target)
        R = next
      }
    }
  })
})
