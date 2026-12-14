import { describe, expect, it } from 'vitest'
import { SHOWN_ORDER, STATE_HEX, STATE_TEXT, shownState } from './palette'

describe('map palette', () => {
  it('«likely» = knows decided by one task; other states unchanged', () => {
    expect(shownState('knows', true)).toBe('likely')
    expect(shownState('knows', false)).toBe('knows')
    expect(shownState('passive', true)).toBe('passive')
  })
  it('every shown state has words and a colour', () => {
    for (const s of SHOWN_ORDER) {
      expect(STATE_TEXT[s].label).toBeTruthy()
      expect(STATE_HEX[s]).toMatch(/^#[0-9a-f]{6}$/)
    }
  })
})
