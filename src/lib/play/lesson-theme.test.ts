import { describe, expect, it } from 'vitest'
import { isLightNow, LIGHT_READY_MECHANICS } from './lesson-theme'

describe('isLightNow', () => {
  it('is light for the chrome (no panel) and for checked panels', () => {
    expect(isLightNow('light', null)).toBe(true)
    expect(isLightNow('light', 'multiple_choice')).toBe(true)
  })
  it('keeps unchecked panels and the board dark', () => {
    expect(isLightNow('light', 'lesson_board')).toBe(false)
    expect(isLightNow('light', 'hidden_role')).toBe(false)
  })
  it('is never light when the student chose dark', () => {
    expect(isLightNow('dark', null)).toBe(false)
    for (const m of LIGHT_READY_MECHANICS) expect(isLightNow('dark', m)).toBe(false)
  })
})
