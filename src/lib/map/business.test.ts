import { describe, expect, it } from 'vitest'
import { BUSINESS_CLUSTERS, isBusinessCluster } from './business'
import { loadMap } from './test-seed'

describe('business filter', () => {
  it('names only clusters that are on the map', () => {
    const codes = new Set(loadMap().clusters.map(c => c.code))
    for (const c of BUSINESS_CLUSTERS) expect(codes.has(c), c).toBe(true)
  })
  it('knows the business topics and nothing else', () => {
    expect(isBusinessCluster('L10')).toBe(true)
    expect(isBusinessCluster('W2')).toBe(true)
    expect(isBusinessCluster('G7')).toBe(false)
  })
})
