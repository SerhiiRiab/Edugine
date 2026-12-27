import { describe, expect, it } from 'vitest'
import { GET_READY_SECONDS, getReadyLeft, startAfterGetReady } from './get-ready'

describe('get ready', () => {
  it('counts down to the start, then 0', () => {
    const now = Date.UTC(2026, 11, 27, 12)
    const at = startAfterGetReady(now)
    expect(getReadyLeft(true, at, now)).toBe(GET_READY_SECONDS)
    expect(getReadyLeft(true, at, now + 4100)).toBe(1)
    expect(getReadyLeft(true, at, now + 5000)).toBe(0)
  })
  it('is 0 when the timer is stopped', () => {
    expect(getReadyLeft(false, startAfterGetReady())).toBe(0)
    expect(getReadyLeft(true, null)).toBe(0)
  })
})
