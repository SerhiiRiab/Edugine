import { describe, expect, it } from 'vitest'
import { funnelStage, isLearning } from './students-core'

const base = { counts: null, test: 'none' as const, trialStatus: null }

describe('students vs funnel', () => {
  it('learns = enrolled, in a group or one to one', () => {
    expect(isLearning('not_enrolled', false, false)).toBe(false)
    expect(isLearning('not_enrolled', true, false)).toBe(true)
    expect(isLearning('not_enrolled', false, true)).toBe(true)
    expect(isLearning('learning', false, false)).toBe(true)
    expect(isLearning('left', false, false)).toBe(true)
  })
  it('picks the furthest funnel step', () => {
    expect(funnelStage(base, null)).toBe('registered')
    expect(funnelStage({ ...base, test: 'in_progress' }, null)).toBe('testing')
    const counts = { knows: 1, passive: 0, border: 0, fog: 0, fading: 0 }
    expect(funnelStage({ ...base, counts }, null)).toBe('map')
    expect(funnelStage({ ...base, counts, trialStatus: 'new' }, null)).toBe('trial_requested')
    expect(funnelStage({ ...base, counts, trialStatus: 'scheduled' }, null)).toBe('trial_scheduled')
    expect(funnelStage({ ...base, counts, trialStatus: 'done' }, null)).toBe('trial_done')
    expect(funnelStage({ ...base, trialStatus: 'done' }, 'opened')).toBe('result')
    expect(funnelStage({ ...base, trialStatus: 'done' }, 'call')).toBe('wants')
  })
})
