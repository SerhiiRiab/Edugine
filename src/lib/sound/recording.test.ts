import { beforeEach, describe, expect, it } from 'vitest'
import { AUTOPLAY_GUARD_MS, claimAutoplay, releaseAutoplay, resetRecordings } from './recording'

describe('lesson recordings play once', () => {
  beforeEach(() => resetRecordings())
  it('a recording starts by itself once in the guard window', () => {
    expect(claimAutoplay('a', 1000)).toBe(true)
    expect(claimAutoplay('a', 2000)).toBe(false)
    expect(claimAutoplay('b', 2000)).toBe(true)
    expect(claimAutoplay('a', 1000 + AUTOPLAY_GUARD_MS)).toBe(true)
  })
  it('a player removed at once lets the next one start it', () => {
    expect(claimAutoplay('a', 1000)).toBe(true)
    releaseAutoplay('a', 1000, 1050)
    expect(claimAutoplay('a', 1060)).toBe(true)
  })
  it('a player removed later keeps the claim', () => {
    expect(claimAutoplay('a', 1000)).toBe(true)
    releaseAutoplay('a', 1000, 2500)
    expect(claimAutoplay('a', 2600)).toBe(false)
  })
})
