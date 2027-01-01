import { beforeEach, describe, expect, it } from 'vitest'
import { AUTOPLAY_GUARD_MS, HAND_OFF_MS, claimAutoplay, handOff, releaseAutoplay, resetRecordings, takeHandOff } from './recording'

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
  it('starts by itself once in a lesson, not again a few seconds later', () => {
    expect(claimAutoplay('a', 1000)).toBe(true)
    expect(claimAutoplay('a', 1000 + 60_000)).toBe(false)
  })
  it('a player remounted mid-play goes on from where it was', () => {
    handOff('a', 12.5, 1000)
    expect(takeHandOff('a', 1000 + HAND_OFF_MS)).toBe(12.5)
    expect(takeHandOff('a', 1000 + HAND_OFF_MS)).toBeNull()
  })
  it('an old hand-off is ignored', () => {
    handOff('a', 12.5, 1000)
    expect(takeHandOff('a', 1001 + HAND_OFF_MS)).toBeNull()
    expect(takeHandOff('b', 1000)).toBeNull()
  })
})
