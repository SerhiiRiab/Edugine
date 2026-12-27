import { describe, expect, it } from 'vitest'
import { computePrepLeft, computeTurnTimeLeft, PREP_SECONDS, turnStartAfterPrep } from './types'
import type { SpeakingChallengeState } from './types'

const base = { status: 'active', turnDuration: 60, wordInterval: 15 } as SpeakingChallengeState

describe('get ready before a turn', () => {
  it('counts down to the turn start, then 0', () => {
    const now = Date.UTC(2026, 11, 27, 10)
    const s = { ...base, turnStartedAt: turnStartAfterPrep(now) }
    expect(computePrepLeft(s, now)).toBe(PREP_SECONDS)
    expect(computePrepLeft(s, now + 2500)).toBe(3)
    expect(computePrepLeft(s, now + PREP_SECONDS * 1000)).toBe(0)
  })
  it('keeps the turn clock full while getting ready', () => {
    const s = { ...base, turnStartedAt: turnStartAfterPrep() }
    expect(computeTurnTimeLeft(s)).toBe(60)
  })
  it('is 0 outside a running turn', () => {
    expect(computePrepLeft({ ...base, status: 'setup', turnStartedAt: turnStartAfterPrep() })).toBe(0)
    expect(computePrepLeft({ ...base, turnStartedAt: null })).toBe(0)
  })
})
