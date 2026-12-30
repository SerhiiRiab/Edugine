import { describe, expect, it } from 'vitest'
import { isLightNow, LIGHT_READY_MECHANICS } from './lesson-theme'

describe('isLightNow', () => {
  it('is light for the chrome (no panel) and for checked panels', () => {
    expect(isLightNow('light', null)).toBe(true)
    expect(isLightNow('light', 'multiple_choice', 'individual')).toBe(true)
    expect(isLightNow('light', 'complete_chat', 'individual')).toBe(true)
  })
  it('keeps unchecked panels and the board dark', () => {
    expect(isLightNow('light', 'lesson_board')).toBe(false)
    expect(isLightNow('light', 'some_new_mechanic', 'shared')).toBe(false)
    expect(isLightNow('light', 'hidden_role')).toBe(true)
    expect(isLightNow('light', 'word_bank', 'shared')).toBe(true)
  })
  it('is never light when the student chose dark', () => {
    expect(isLightNow('dark', null)).toBe(false)
    for (const key of LIGHT_READY_MECHANICS) {
      const [m, mode] = key.split(':')
      expect(isLightNow('dark', m, mode)).toBe(false)
    }
  })
})
